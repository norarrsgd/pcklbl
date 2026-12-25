// The net anchors both the elevated baseline camera and its inverse.
const distance = 88
const horizontal = 25
const vertical = 15.6
export const netY = 435

export function project(X: number, Y: number) {
  const scale = distance / (distance - Y)
  return { x: 480 + horizontal * X * scale, y: netY + vertical * Y * scale, scale }
}

export function unproject(x: number, y: number) {
  const scale = 1 + (y - netY) / (distance * vertical)
  return { X: (x - 480) / (horizontal * scale), Y: (y - netY) / (vertical * scale) }
}
