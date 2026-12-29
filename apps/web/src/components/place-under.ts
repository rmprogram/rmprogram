type Edges = { left: number; right: number; top: number; bottom: number }
type Size = { width: number; height: number }

const GAP = 8
const MARGIN = 12

/** Dónde poner un recuadro centrado bajo un botón. Si no cabe, encima; si tampoco, dentro de la pantalla. */
export function placeUnder(button: Edges, box: Size, screen: Size): { x: number; y: number } {
  const within = (value: number, max: number) => Math.max(MARGIN, Math.min(value, max - MARGIN))
  const x = within((button.left + button.right - box.width) / 2, screen.width - box.width)
  const below = button.bottom + GAP
  const above = button.top - GAP - box.height
  const lowest = screen.height - box.height
  if (below <= lowest - MARGIN) return { x, y: below }
  return { x, y: above >= MARGIN ? above : within(lowest, lowest) }
}
