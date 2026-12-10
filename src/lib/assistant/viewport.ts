/** The part of the visual viewport that matters for fitting the terminal. */
export interface VisualBox {
  height: number;
  offsetTop: number;
}

/**
 * How many pixels at the bottom of the layout viewport are out of sight,
 * usually behind the on-screen keyboard. Fixed elements are laid out against
 * the layout viewport, which most mobile browsers leave as it is when the
 * keyboard opens: only the visual viewport shrinks (and may scroll).
 */
export function hiddenBottom(layoutHeight: number, visual: VisualBox): number {
  return Math.max(0, Math.round(layoutHeight - visual.height - visual.offsetTop));
}

/** Below this, a difference is browser chrome settling, not a keyboard. */
export const keyboardThreshold = 80;
