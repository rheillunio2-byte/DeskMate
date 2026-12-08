import { useEffect, useRef } from "react";
import * as THREE from "three";
import { defaultAppearance } from "../../../shared/appearance";
import type { Appearance } from "../../../shared/appearance";
import type { ManualAnimation } from "../../../shared/animations";
import type { Avatar } from "../avatars/types";
import { createBuiltinAvatar } from "../avatars/builtin";
import { createVrmAvatar } from "../avatars/vrmAvatar";
import { AnimationDriver } from "../animation/driver";
import { loadVrm } from "../vrm/loadVrm";
import { StageRenderer } from "../rendering/StageRenderer";
import type { PixelDetail } from "../../../shared/pixel";
import type { VrmRuntimeReport } from "../vrm/loadVrm";

export type PreviewStatus =
  | { state: "loading"; progress: number }
  | { state: "ready"; report: VrmRuntimeReport | null }
  | { state: "error"; message: string };

type Props = {
  /** deskmate-vrm:// URL of a library character, or null for the built-in companion. */
  url: string | null;
  onStatus: (status: PreviewStatus) => void;
  /** When provided, called once with a small PNG data URL after the model first renders. */
  onThumbnail?: (dataUrl: string) => void;
  /** Look of the built-in companion (ignored for VRM models). */
  appearance?: Appearance;
  /** Change `nonce` to play `name` once in the preview. */
  play?: { name: ManualAnimation; nonce: number } | null;
  /** Slowly rotate the model so it can be inspected. */
  turntable?: boolean;
  /** 2D mode: flat, pixelated look. */
  flat?: boolean;
  /** Pixel size in 2D mode. */
  pixelDetail?: PixelDetail;
};

const FRAME_INTERVAL = 1000 / 30;

/**
 * Standalone 3D preview for the Characters/Customize screens. It owns its own renderer and render
 * loop, which exist only while this component is mounted, so no background 3D work runs when hidden.
 */
export default function CharacterPreview({ url, onStatus, onThumbnail, appearance, play, turntable = true, flat = false, pixelDetail = "medium" }: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef(onStatus);
  const thumbRef = useRef(onThumbnail);
  const appearanceRef = useRef<Appearance>(appearance ?? defaultAppearance);
  const avatarRef = useRef<Avatar | null>(null);
  const driverRef = useRef<AnimationDriver | null>(null);
  statusRef.current = onStatus;
  thumbRef.current = onThumbnail;
  appearanceRef.current = appearance ?? defaultAppearance;
  const flatRef = useRef(flat);
  flatRef.current = flat;
  const detailRef = useRef<PixelDetail>(pixelDetail);
  detailRef.current = pixelDetail;
  const stageRendererRef = useRef<StageRenderer | null>(null);
  const character = appearance?.character;

  // Live appearance updates without rebuilding the scene.
  useEffect(() => {
    avatarRef.current?.applyAppearance?.(appearance ?? defaultAppearance);
  }, [appearance]);

  // 2D / 3D switch and pixel size without rebuilding the scene.
  useEffect(() => {
    try {
      stageRendererRef.current?.configure(flat, pixelDetail);
    } catch (error) {
      console.error("Preview could not switch render style", error);
    }
    avatarRef.current?.setFlat?.(flat);
  }, [flat, pixelDetail]);

  // Trigger animations on request.
  useEffect(() => {
    if (play) driverRef.current?.engine.play(play.name);
  }, [play]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-2.35, 2.35, 2.35, -2.35, 0.1, 100);
    camera.position.set(0, 0, 12);
    const renderer = new StageRenderer(mount);
    renderer.configure(flatRef.current, detailRef.current);
    stageRendererRef.current = renderer;
    scene.add(new THREE.AmbientLight(0xffffff, 1.6));
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(-3, 5, 8);
    scene.add(key);

    const stage = new THREE.Group();
    scene.add(stage);

    // Previews never act on their own: they idle, and play only what the user asks for.
    const driver = new AnimationDriver(Math.random, false);
    driverRef.current = driver;

    let avatar: Avatar | null = null;
    let running = true;
    let rafId = 0;
    let lastRender = 0;
    let time = 0;
    let framesSinceReady = -1; // -1 until an avatar exists
    let thumbnailSent = false;

    const captureThumbnail = () => {
      const callback = thumbRef.current;
      if (!callback || thumbnailSent) return;
      thumbnailSent = true;
      try {
        stage.rotation.y = 0; // front view for the thumbnail
        renderer.render(scene, camera); // render right before reading so the buffer is valid
        const small = document.createElement("canvas");
        small.width = 192;
        small.height = 192;
        const context = small.getContext("2d");
        if (!context) return;
        context.drawImage(renderer.canvas, 0, 0, 192, 192);
        callback(small.toDataURL("image/png"));
      } catch (error) {
        console.error("Thumbnail capture failed", error);
      }
    };

    const start = async () => {
      if (url === null) {
        avatar = createBuiltinAvatar(appearanceRef.current);
        avatar.setFlat?.(flatRef.current);
        avatarRef.current = avatar;
        stage.add(avatar.root);
        statusRef.current({ state: "ready", report: null });
        framesSinceReady = 0;
        return;
      }
      statusRef.current({ state: "loading", progress: 0 });
      try {
        const loaded = await loadVrm(url, (progress) => {
          if (running) statusRef.current({ state: "loading", progress });
        });
        if (!running) {
          loaded.vrm.scene.removeFromParent();
          return;
        }
        avatar = createVrmAvatar(loaded.vrm);
        avatar.setFlat?.(flatRef.current);
        avatarRef.current = avatar;
        stage.add(avatar.root);
        statusRef.current({ state: "ready", report: loaded.report });
        framesSinceReady = 0;
      } catch (error) {
        if (running) {
          statusRef.current({ state: "error", message: error instanceof Error ? error.message : "The model could not be loaded." });
        }
      }
    };
    void start();

    const resize = () => renderer.resize();
    window.addEventListener("resize", resize);

    const animate = (now: number) => {
      if (!running) return;
      rafId = requestAnimationFrame(animate);
      if (now - lastRender < FRAME_INTERVAL - 1) return;
      const delta = Math.min((now - lastRender) / 1000, 0.1);
      lastRender = now;
      time += delta;
      const pose = driver.step(delta, time, { paused: false, dragging: false });
      const walking = driver.engine.moving;
      if (flatRef.current) {
        stage.rotation.y = 0; // 2D has no depth to show off
      } else if (turntable) {
        stage.rotation.y = walking ? Math.sin(time * 0.9) * 0.6 : Math.sin(time * 0.6) * 0.45;
      }
      avatar?.update({ delta, time, pose });
      renderer.render(scene, camera);
      if (framesSinceReady >= 0 && ++framesSinceReady === 6 && url !== null) captureThumbnail();
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      running = false;
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      avatarRef.current = null;
      driverRef.current = null;
      avatar?.dispose();
      stageRendererRef.current = null;
      renderer.dispose();
    };
  }, [url, turntable, character]); // a different built-in character needs a different model

  return <div className="preview-stage" ref={mountRef} aria-label="Character preview" />;
}
