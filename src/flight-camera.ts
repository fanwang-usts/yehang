type Size = { readonly width: number; readonly height: number }
type FlightFraming = 'coast' | 'world' | 'kyoto'

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/** Keep the full viewport inside the painted terrain when zooming out. */
export function flightCameraZoom(view: Size, terrain: Size, framing: FlightFraming, cinematic = 1): number {
  const previous = framing === 'coast' ? clamp(view.width / 1250, 0.69, 1.13)
    : clamp(view.width / (framing === 'kyoto' ? 1770 : 1550), 0.64, 0.96)
  const coverage = Math.max(view.width / terrain.width, view.height / terrain.height)
  return Math.max(coverage, previous * 0.82 * cinematic)
}