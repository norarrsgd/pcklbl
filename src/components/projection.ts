// The net anchors both the elevated baseline camera and its inverse.
export const cameraY = 72
export const courtWidth = 1280
export const courtHeight = 1080
const horizontal = 34
const vertical = 14.8
export const netY = 397

export function project(X: number, Y: number) {
  const scale = cameraY / (cameraY - Y)
  return { x: courtWidth / 2 + horizontal * X * scale, y: netY + vertical * Y * scale, scale }
}

export function unproject(x: number, y: number) {
  const scale = 1 + (y - netY) / (cameraY * vertical)
  return { X: (x - courtWidth / 2) / (horizontal * scale), Y: (y - netY) / (vertical * scale) }
}
