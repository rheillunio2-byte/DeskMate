// Pixel-art rendering plan for the 2D look. Pure so it can be tested.
export const PIXEL_DETAILS = ["fine", "medium", "chunky"] as const;
export type PixelDetail = (typeof PIXEL_DETAILS)[number];

/** Approximate number of rendered pixels across the companion's window for each detail level. */
export const PIXEL_TARGET: Record<PixelDetail, number> = { fine: 112, medium: 72, chunky: 48 };

export type PixelPlan = {
  /** Size of one art pixel in CSS pixels (always a whole number >= 2, so pixels stay square and even). */
  pixel: number;
  /** Width/height of the low-resolution drawing buffer. */
  buffer: number;
};

export function pixelPlan(windowSide: number, detail: PixelDetail): PixelPlan {
  const side = Math.max(1, Math.round(windowSide));
  const pixel = Math.max(2, Math.round(side / PIXEL_TARGET[detail]));
  return { pixel, buffer: Math.max(1, Math.floor(side / pixel)) };
}

export function isPixelDetail(value: unknown): value is PixelDetail {
  return typeof value === "string" && (PIXEL_DETAILS as readonly string[]).includes(value);
}
