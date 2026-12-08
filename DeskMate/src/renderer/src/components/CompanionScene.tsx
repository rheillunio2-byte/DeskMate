import { useEffect, useRef } from "react";
import * as THREE from "three";
import { defaultAppearance } from "../../../shared/appearance";
import type { Appearance, RenderStyle } from "../../../shared/appearance";
import type { Avatar } from "../avatars/types";
import { createBuiltinAvatar } from "../avatars/builtin";
import { createVrmAvatar } from "../avatars/vrmAvatar";
import { AnimationDriver } from "../animation/driver";
import { ARRIVE_DISTANCE } from "../behavior/behaviorEngine";
import { loadVrm } from "../vrm/loadVrm";
import { buildConfig } from "../behavior/personalityConfig";
import { startFall, stepFall } from "../animation/fall";
import type { FallState } from "../animation/fall";
import type { PersonalitySetting } from "../../../shared/personality";
import { StageRenderer } from "../rendering/StageRenderer";
import type { PixelDetail } from "../../../shared/pixel";

const FRAME_INTERVAL_2D = 1000 / 24; // pixel art reads best at a slightly lower frame rate and costs less
const FRAME_INTERVAL_LOW = 1000 / 15; // low-performance mode
const REVERSE_COOLDOWN_MS = 400; // avoid flip-flopping when several moves hit the screen edge at once
const REDUCED_MOTION_SCALE = 0.55;
const VIEW_SIZE = 4.7; // world units across the stage camera
const CLICK_MAX_MOVE = 5; // px of pointer travel still counted as a click
const CLICK_MAX_MS = 350;
const CURSOR_STALE_MS = 800; // ignore cursor data older than this (e.g. polling stopped)

type Prefs = {
  scale: number;
  autonomous: boolean;
  appearance: Appearance;
  renderStyle: RenderStyle;
  pixelDetail: PixelDetail;
  personality: PersonalitySetting;
  roam: boolean;
  stayOnFloor: boolean;
  fpsLimit: 30 | 60;
  lowPerformance: boolean;
  reducedMotion: boolean;
  cursorAwareness: boolean;
  cursorFollow: boolean;
};

export default function CompanionScene() {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-2.35, 2.35, 2.35, -2.35, 0.1, 100);
    camera.position.set(0, 0, 12);

    const stage = new StageRenderer(mount);

    scene.add(new THREE.AmbientLight(0xffffff, 1.6));
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(-3, 5, 8);
    scene.add(key);

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.9, 32),
      new THREE.MeshBasicMaterial({ color: 0x8b7bd8, transparent: true, opacity: 0.2 })
    );
    shadow.scale.set(1.5, 0.28, 1);
    shadow.position.set(0, -1.97, -0.3);
    scene.add(shadow);

    // `character` is positioned and turned by this scene; the avatar inside owns its own animation.
    const character = new THREE.Group();
    scene.add(character);

    /* ---------- animation: behaviour engine + pose solver, shared by every avatar ---------- */
    const driver = new AnimationDriver(Math.random, true);
    let appearance: Appearance = defaultAppearance;
    let appearanceKey = JSON.stringify(appearance);
    let flat = false;
    let pixelDetail: PixelDetail = "medium";
    let awareness = true;
    let roam = true;
    let fpsLimit: 30 | 60 = 30;
    let lowPerformance = false;
    let walkSpeed = 1;
    let gazeScale = 1;
    let behaviourKey = "";
    let roamRem = 0;
    let lastReverseAt = 0;

    // Gravity: when "stay on floor" is on, a companion left above the bottom of the screen falls to it.
    let floorMode = true;
    let fallState: FallState | null = null;
    let fallRem = 0;
    let lastFloorCheck = 0;
    let checkingFloor = false;
    const FLOOR_RECHECK_MS = 3000;
    const checkFloor = async () => {
      if (checkingFloor) return;
      checkingFloor = true;
      try {
        const { gap } = await window.deskMate.getFloorGap();
        if (running && floorMode && !dragging && fallState === null) fallState = startFall(gap);
      } catch {
        /* the overlay may be closing */
      } finally {
        checkingFloor = false;
      }
    };

    // Errors are reported once per kind to the local log, so a blank companion can always be diagnosed.
    const reported = new Map<string, number>();
    const report = (where: string, error: unknown) => {
      const text = `${where}: ${error instanceof Error ? `${error.message}\n${error.stack ?? ""}` : String(error)}`;
      const key = text.slice(0, 160);
      const last = reported.get(key) ?? 0;
      if (Date.now() - last < 10_000) return;
      reported.set(key, Date.now());
      console.warn(text); // warn, not error: main already receives it through the log channel below
      window.deskMate.log("error", text).catch(() => {});
    };
    let failures = 0;

    /* ---------- avatar management: built-in character or the active VRM ---------- */
    let avatar: Avatar = createBuiltinAvatar(appearance);
    let avatarKind: "builtin" | "vrm" = "builtin";
    character.add(avatar.root);

    const swapAvatar = (next: Avatar, kind: "builtin" | "vrm") => {
      const previous = avatar;
      avatar = next;
      avatarKind = kind;
      character.add(next.root);
      next.setFlat?.(flat);
      previous.dispose(); // frees geometries, materials and textures of the replaced model
    };

    let running = true;
    let loadToken = 0;
    const applyActiveCharacter = async () => {
      const token = ++loadToken; // a newer request invalidates any load still in flight
      try {
        const list = await window.deskMate.listCharacters();
        if (token !== loadToken || !running) return;
        const active = list.characters.find((c) => c.id === list.activeId && !c.missing);
        if (!active) {
          if (avatarKind !== "builtin") swapAvatar(createBuiltinAvatar(appearance), "builtin");
          return;
        }
        const loaded = await loadVrm(active.url);
        if (token !== loadToken || !running) {
          loaded.vrm.scene.removeFromParent();
          return;
        }
        swapAvatar(createVrmAvatar(loaded.vrm), "vrm");
      } catch (error) {
        console.error("DeskMate could not load the active character; using the built-in companion.", error);
        if (token === loadToken && running && avatarKind !== "builtin") swapAvatar(createBuiltinAvatar(appearance), "builtin");
      }
    };
    void applyActiveCharacter();
    const unsubscribeCharacters = window.deskMate.onCharactersChanged(() => { void applyActiveCharacter(); });

    /* ---------- state ---------- */
    let paused = false;
    let rafId = 0;
    let lastRender = 0;
    let yaw = 0;
    let flip = 1;
    let lean = 0;
    let time = 0;
    let x = 0;
    let dragging = false;
    let lastPointer = { x: 0, y: 0 };
    let pressStart = { x: 0, y: 0, at: 0 };
    let currentScale = 1;
    let cursor: { dx: number; dy: number } | null = null;
    let cursorAt = 0;
    let gazeYaw = 0;
    let gazePitch = 0;
    let followRemX = 0;
    let followRemY = 0;

    const applyPrefs = (prefs: Prefs) => {
      currentScale = prefs.scale; // the window size already reflects the scale; the camera is fixed
      awareness = prefs.cursorAwareness;
      roam = prefs.roam;
      const wasFloor = floorMode;
      floorMode = prefs.stayOnFloor;
      if (!floorMode) fallState = null;
      else if (!wasFloor) void checkFloor();
      fpsLimit = prefs.fpsLimit;
      driver.motionScale = prefs.reducedMotion ? REDUCED_MOTION_SCALE : 1;
      if (prefs.lowPerformance !== lowPerformance) {
        lowPerformance = prefs.lowPerformance;
        stage.setLowPower(lowPerformance);
      }

      // Personality + flags -> behaviour tuning (only rebuilt when something relevant changed).
      const nextBehaviourKey = JSON.stringify([prefs.personality, prefs.autonomous, prefs.cursorFollow, prefs.reducedMotion]);
      if (nextBehaviourKey !== behaviourKey) {
        behaviourKey = nextBehaviourKey;
        const config = buildConfig(prefs.personality, {
          autonomous: prefs.autonomous,
          follow: prefs.cursorFollow,
          reducedMotion: prefs.reducedMotion
        });
        driver.engine.applyConfig(config);
        walkSpeed = config.walkSpeed;
        gazeScale = config.gazeScale;
      }

      const nextFlat = prefs.renderStyle === "2d";
      if (nextFlat !== flat || prefs.pixelDetail !== pixelDetail) {
        flat = nextFlat;
        pixelDetail = prefs.pixelDetail;
        try {
          stage.configure(flat, pixelDetail);
        } catch (error) {
          report("Switching render style failed; staying in 3D", error);
          flat = false;
          stage.configure(false, pixelDetail);
        }
        avatar.setFlat?.(flat);
      }
      const key2 = JSON.stringify(prefs.appearance);
      if (key2 !== appearanceKey) {
        appearanceKey = key2;
        appearance = prefs.appearance;
        if (avatarKind === "builtin") {
          if (avatar.character !== appearance.character) swapAvatar(createBuiltinAvatar(appearance), "builtin");
          else avatar.applyAppearance?.(appearance);
        }
      }
    };

    const unsubscribePaused = window.deskMate.onPausedChanged((value) => { paused = value; });
    const unsubscribeState = window.deskMate.onStateChanged((state) => applyPrefs(state.settings));
    const unsubscribeAnimation = window.deskMate.onPlayAnimation((name, id) => {
      const started = driver.engine.play(name);
      window.deskMate.ackAnimation(id, started).catch(() => {}); // tell the settings window whether it really started
    });
    const unsubscribeCursor = window.deskMate.onCursor((position) => {
      cursor = position ? { dx: position.dx, dy: position.dy } : null;
      cursorAt = performance.now();
    });
    window.deskMate.getPreferences().then((prefs) => {
      paused = prefs.paused;
      applyPrefs(prefs);
    }).catch(() => {});

    /* ---------- input: drag to move, click to poke, scroll to resize ---------- */
    const onPointerDown = (event: PointerEvent) => {
      dragging = true;
      lastPointer = { x: event.screenX, y: event.screenY };
      pressStart = { x: event.screenX, y: event.screenY, at: performance.now() };
      mount.setPointerCapture?.(event.pointerId);
    };
    // Pointer deltas are coalesced to one IPC call per display frame to avoid flooding the main process.
    let pendingDx = 0;
    let pendingDy = 0;
    let flushScheduled = false;
    const flushDrag = () => {
      flushScheduled = false;
      const dx = pendingDx;
      const dy = pendingDy;
      pendingDx = 0;
      pendingDy = 0;
      if (dx !== 0 || dy !== 0) window.deskMate.moveOverlayBy(dx, dy).catch(() => {});
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!dragging) return;
      pendingDx += event.screenX - lastPointer.x;
      pendingDy += event.screenY - lastPointer.y;
      lastPointer = { x: event.screenX, y: event.screenY };
      if (!flushScheduled) {
        flushScheduled = true;
        requestAnimationFrame(flushDrag);
      }
    };
    const onPointerUp = (event: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      if (floorMode) void checkFloor(); // let go mid-air: fall back down
      const moved = Math.hypot(event.screenX - pressStart.x, event.screenY - pressStart.y);
      const quick = performance.now() - pressStart.at < CLICK_MAX_MS;
      if (event.type === "pointerup" && moved <= CLICK_MAX_MOVE && quick) driver.engine.poke();
    };
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const factor = event.deltaY < 0 ? 1.08 : 1 / 1.08;
      window.deskMate.setScale(currentScale * factor).catch(() => {}); // main clamps, rounds and resizes
    };
    // Listeners live on the container (not the canvas) because the canvas is replaced when switching 2D/3D.
    mount.addEventListener("pointerdown", onPointerDown);
    mount.addEventListener("pointermove", onPointerMove);
    mount.addEventListener("pointerup", onPointerUp);
    mount.addEventListener("pointercancel", onPointerUp);
    mount.addEventListener("wheel", onWheel, { passive: false });

    const resize = () => stage.resize();
    window.addEventListener("resize", resize);

    const clamp = THREE.MathUtils.clamp;

    /** Draws one frame. Returns false when it was skipped to honour the frame-rate cap. */
    const frame = (now: number): boolean => {
      const interval = lowPerformance ? FRAME_INTERVAL_LOW : flat ? FRAME_INTERVAL_2D : 1000 / fpsLimit;
      if (now - lastRender < interval - 1) return false;
      const delta = Math.min((now - lastRender) / 1000, 0.1);
      lastRender = now;
      time += delta;

      // Cursor: only the position relative to this window, only while enabled in main, and ignored when stale.
      const cursorFresh = cursor !== null && now - cursorAt < CURSOR_STALE_MS;
      // On the floor the companion only walks sideways, so a cursor high above counts as closer than it looks.
      const cursorDistance = cursorFresh && cursor ? Math.hypot(cursor.dx, floorMode ? cursor.dy * 0.25 : cursor.dy) : null;

      // Gaze: smoothed head turn toward the cursor (when cursor awareness is on).
      const gazeEnabled = awareness && cursorFresh && cursor !== null;
      const targetYaw = gazeEnabled && cursor ? clamp(cursor.dx / 500, -1, 1) * 0.6 * gazeScale : 0;
      const targetPitch = gazeEnabled && cursor ? clamp(cursor.dy / 450, -1, 1) * 0.3 * gazeScale : 0;
      const smooth = 1 - Math.exp(-6 * delta);
      gazeYaw += (targetYaw - gazeYaw) * smooth;
      gazePitch += (targetPitch - gazePitch) * smooth;

      if (floorMode && !dragging && !paused && fallState === null && now - lastFloorCheck > FLOOR_RECHECK_MS) {
        lastFloorCheck = now;
        void checkFloor(); // cheap safety net: taskbar moved, display changed, window resized
      }

      const pose = driver.step(delta, time, {
        paused,
        dragging,
        falling: fallState !== null,
        cursorDistance,
        gaze: { yaw: gazeYaw, pitch: gazePitch }
      });
      const state = driver.engine.state;
      const walking = driver.engine.moving;
      const following = driver.engine.following;

      // Gravity: move the window down the exact remaining distance (it can never overshoot the floor).
      if (dragging) {
        fallState = null;
        fallRem = 0;
      } else if (fallState && !paused) {
        const step = stepFall(fallState, delta);
        fallRem += step.dy;
        const my = Math.trunc(fallRem);
        if (my !== 0) {
          fallRem -= my;
          window.deskMate.moveOverlayBy(0, my, true).catch(() => {});
        }
        if (step.landed) {
          const rest = Math.round(fallRem);
          if (rest !== 0) window.deskMate.moveOverlayBy(0, rest, true).catch(() => {});
          driver.engine.land(step.impact); // "whoa!" after a long drop
          fallState = null;
          fallRem = 0;
          lastFloorCheck = now;
        }
      }

      if (walking && roam) {
        // Roaming: walk along the real screen by moving the whole window; the character stays centred in it.
        x += (0 - x) * Math.min(1, delta * 6);
        character.position.x = x;
        const speed = clamp(mount.clientWidth * 0.45, 50, 200) * walkSpeed; // px per second
        roamRem += driver.engine.direction * speed * delta;
        const mx = Math.trunc(roamRem);
        if (mx !== 0) {
          roamRem -= mx;
          if (cursor) cursor.dx -= mx; // keep the cursor offset consistent while the window moves
          window.deskMate.moveOverlayBy(mx, 0, true).then((moved) => {
            // The window could not move as far as asked: we reached the edge of the screen, so turn around.
            if (moved && Math.abs(moved.dx) < Math.abs(mx) && performance.now() - lastReverseAt > REVERSE_COOLDOWN_MS) {
              lastReverseAt = performance.now();
              driver.engine.reverse();
            }
          }).catch(() => {});
        }
      } else if (walking) {
        roamRem = 0;
        x += driver.engine.direction * delta * 0.3 * walkSpeed;
        if (x > 0.8) { x = 0.8; driver.engine.reverse(); }
        if (x < -0.8) { x = -0.8; driver.engine.reverse(); }
        const snap = stage.snapUnit(VIEW_SIZE);
        character.position.x = snap > 0 ? Math.round(x / snap) * snap : x; // 2D: stay on the pixel grid
      } else {
        roamRem = 0;
      }

      // Following: walk the whole window toward the cursor, stopping when close.
      if (following && cursor && cursorDistance !== null && cursorDistance > 0) {
        const speed = clamp(mount.clientWidth * 0.7, 80, 260) * walkSpeed; // px per second, scaled with size
        const step = Math.min(speed * delta, Math.max(0, cursorDistance - ARRIVE_DISTANCE));
        if (floorMode) {
          // On the floor it only walks sideways, and stops once it is standing under the cursor.
          followRemX += Math.abs(cursor.dx) > 30 ? Math.sign(cursor.dx) * step : 0;
          followRemY = 0;
        } else {
          followRemX += (cursor.dx / cursorDistance) * step;
          followRemY += (cursor.dy / cursorDistance) * step;
        }
        const mx = Math.trunc(followRemX);
        const my = Math.trunc(followRemY);
        if (mx !== 0 || my !== 0) {
          followRemX -= mx;
          followRemY -= my;
          cursor.dx -= mx; // dead reckoning until the next cursor update arrives
          cursor.dy -= my;
          window.deskMate.moveOverlayBy(mx, my, true).catch(() => {}); // strict: following never leaves the screen
        }
      } else {
        followRemX = 0;
        followRemY = 0;
      }

      const moving = walking || following;
      const facing = following && cursor ? (Math.sign(cursor.dx) || 1) : driver.engine.direction;
      const idleLike = state === "idle" || state === "sitting" || state === "waving";

      if (flat) {
        // 2D: no turning in depth. Flip horizontally to face the way we move and lean slightly into it.
        yaw += (0 - yaw) * Math.min(1, delta * 12);
        character.rotation.y = 0;
        flip += ((moving ? facing : 1) - flip) * Math.min(1, delta * 14);
        character.scale.x = Math.abs(flip) < 0.04 ? (flip < 0 ? -0.04 : 0.04) : flip;
        lean += ((moving ? -facing * 0.06 : 0) - lean) * Math.min(1, delta * 10);
        character.rotation.z = lean;
      } else {
        flip = 1;
        lean = 0;
        character.scale.x = 1;
        character.rotation.z = 0;
        // 3D: smooth three-quarter turn toward the way we move; when idle, turn slightly toward the cursor.
        const targetBodyYaw = moving ? facing * 0.5 : idleLike ? gazeYaw * 0.5 : 0;
        yaw += (targetBodyYaw - yaw) * Math.min(1, delta * 8);
        character.rotation.y = yaw;
      }

      avatar.update({ delta, time, pose });
      stage.render(scene, camera);
      return true;
    };

    // A frame that throws must never leave the companion blank: report it, then recover step by step.
    const animate = (now: number) => {
      if (!running) return;
      rafId = requestAnimationFrame(animate);
      try {
        // Only a frame that actually drew proves things are healthy. (Skipped frames must not reset the counter,
        // otherwise a failing frame on a 60 Hz display capped to 30 FPS would never reach the recovery steps.)
        if (frame(now)) failures = 0;
      } catch (error) {
        failures++;
        report(`Frame failed (#${failures}, style=${flat ? "2d" : "3d"})`, error);
        try {
          if (failures === 3) {
            swapAvatar(createBuiltinAvatar(appearance), "builtin"); // 1) rebuild the character
          } else if (failures === 6 && flat) {
            flat = false; // 2) fall back to 3D
            stage.configure(false, pixelDetail);
            avatar.setFlat?.(false);
          }
        } catch (recoveryError) {
          report("Recovery failed", recoveryError);
        }
      }
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      running = false;
      loadToken++;
      cancelAnimationFrame(rafId);
      unsubscribePaused();
      unsubscribeState();
      unsubscribeCharacters();
      unsubscribeAnimation();
      unsubscribeCursor();
      window.removeEventListener("resize", resize);
      mount.removeEventListener("pointerdown", onPointerDown);
      mount.removeEventListener("pointermove", onPointerMove);
      mount.removeEventListener("pointerup", onPointerUp);
      mount.removeEventListener("pointercancel", onPointerUp);
      mount.removeEventListener("wheel", onWheel);
      avatar.dispose();
      shadow.geometry.dispose();
      shadow.material.dispose();
      stage.dispose();
    };
  }, []);

  return <div className="companion-stage" ref={mountRef} aria-label="DeskMate 3D companion" />;
}
