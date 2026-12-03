/** Camera-only painted bleed; outside the authored map there are no playable landmarks. */
export function paintTerrainBackdrop(source: HTMLCanvasElement | HTMLImageElement) {
  const size = source instanceof HTMLImageElement
    ? { width: source.naturalWidth, height: source.naturalHeight }
    : source
  const downsample = 512 / Math.max(size.width, size.height)
  const w = Math.max(1, Math.round(size.width * downsample))
  const h = Math.max(1, Math.round(size.height * downsample))
  const canvas = document.createElement('canvas')
  canvas.width = w * 3
  canvas.height = h * 3
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'

  for (const row of [-1, 0, 1]) {
    for (const col of [-1, 0, 1]) {
      ctx.save()
      ctx.translate((col + 1 + (col === 0 ? 0 : 1)) * w, (row + 1 + (row === 0 ? 0 : 1)) * h)
      ctx.scale(col === 0 ? 1 : -1, row === 0 ? 1 : -1)
      ctx.drawImage(source, 0, 0, w, h)
      ctx.restore()
    }
  }

  // Fade reflected detail outward without putting a color seam at the map edge.
  function fade(width: number, height: number, horizontal: boolean) {
    const gradient = ctx.createLinearGradient(0, 0, horizontal ? width : 0, horizontal ? 0 : height)
    for (const [offset, alpha] of [[0, .9], [1 / 6, .73], [1 / 3, 0], [2 / 3, 0], [5 / 6, .73], [1, .9]]) {
      gradient.addColorStop(offset, 'rgba(10, 24, 40, ' + alpha + ')')
    }
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, width, height)
  }
  fade(canvas.width, canvas.height, true)
  fade(canvas.width, canvas.height, false)
  return canvas
}
