export function withinRadius(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  radius: number,
): boolean {
  const dx = ax - bx
  const dy = ay - by
  return dx * dx + dy * dy <= radius * radius
}
