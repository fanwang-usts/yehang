type Size = { readonly width: number; readonly height: number }
type FlightFraming = 'coast' | 'world' | 'kyoto'

export const FLIGHT_VIEW_MULTIPLIER = 1.5
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/** Preserve the previous framing and cinematic cues, but show 1.5 times that span on both axes. */
export function flightCameraZoom(view: Size, terrain: Size, framing: FlightFraming, cinematic = 1): number {
  const previous = framing === 'coast' ? clamp(view.width / 1250, 0.69, 1.13)
    : clamp(view.width / (framing === 'kyoto' ? 1770 : 1550), 0.64, 0.96)
  const coverage = Math.max(view.width / terrain.width, view.height / terrain.height)
  return Math.max(coverage, previous * 0.82 * cinematic) / FLIGHT_VIEW_MULTIPLIER
}

/** Enlarge camera-only limits when the viewport exceeds the map. Do not change flight bounds. */
export function flightCameraBounds(view: Size, terrain: Size, zoom: number) {
  const marginX = Math.ceil(Math.max(0, (view.width / zoom - terrain.width) / 2))
  const marginY = Math.ceil(Math.max(0, (view.height / zoom - terrain.height) / 2))
  return {
    x: marginX ? -marginX : 0, y: marginY ? -marginY : 0,
    width: terrain.width + marginX * 2, height: terrain.height + marginY * 2,
  }
}

/** Thin aircraft still need a readable silhouette on portrait devices. */
export function flightAircraftScale(zoom: number) {
  return Math.max(1, 19 / (60 * zoom))
}
