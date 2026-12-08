import * as THREE from "three";
import { pixelPlan } from "../../../shared/pixel";
import type { PixelDetail } from "../../../shared/pixel";

/**
 * Owns the WebGL renderer for a stage. In 3D it renders smoothly at the display's resolution. In 2D it
 * renders into a small drawing buffer (a whole number of CSS pixels per art pixel) and the browser scales it
 * up with nearest-neighbour filtering, giving crisp pixel art. Anti-aliasing is only enabled in 3D, because
 * it would blur the pixel edges, so switching style swaps in a fresh renderer.
 */
export class StageRenderer {
  renderer!: THREE.WebGLRenderer;
  private flat = false;
  private detail: PixelDetail = "medium";
  private lowPower = false;

  constructor(private readonly mount: HTMLElement) {
    this.create(false);
  }

  get canvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  get isFlat(): boolean {
    return this.flat;
  }

  private create(flat: boolean) {
    const previous = this.renderer as THREE.WebGLRenderer | undefined;
    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: !flat });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor(0x000000, 0);
    this.flat = flat;
    this.mount.appendChild(this.renderer.domElement);
    if (previous) {
      previous.domElement.remove();
      previous.dispose();
      previous.forceContextLoss(); // browsers cap the number of live WebGL contexts
    }
    this.resize();
  }

  /** Low-performance mode: draw 3D at 1x resolution regardless of display scaling. */
  setLowPower(value: boolean) {
    if (value === this.lowPower) return;
    this.lowPower = value;
    this.resize();
  }

  /** Applies the 2D/3D choice and pixel detail. Only 2D<->3D switches create a new renderer. */
  configure(flat: boolean, detail: PixelDetail) {
    this.detail = detail;
    if (flat !== this.flat) this.create(flat);
    else this.resize();
  }

  resize() {
    const width = Math.max(1, this.mount.clientWidth);
    const height = Math.max(1, this.mount.clientHeight);
    const canvas = this.renderer.domElement;
    if (this.flat) {
      const { pixel } = pixelPlan(Math.max(width, height), this.detail);
      this.renderer.setPixelRatio(1 / pixel);
      canvas.style.imageRendering = "pixelated";
    } else {
      this.renderer.setPixelRatio(this.lowPower ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      canvas.style.imageRendering = "auto";
    }
    this.renderer.setSize(width, height, false); // CSS keeps the canvas filling its container
  }

  /** In 2D, the size of one art pixel in world units, for snapping movement to the pixel grid (0 in 3D). */
  snapUnit(viewSize: number): number {
    if (!this.flat) return 0;
    const side = Math.max(this.mount.clientWidth, this.mount.clientHeight, 1);
    return viewSize / pixelPlan(side, this.detail).buffer;
  }

  render(scene: THREE.Scene, camera: THREE.Camera) {
    this.renderer.render(scene, camera);
  }

  dispose() {
    this.renderer.domElement.remove();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
