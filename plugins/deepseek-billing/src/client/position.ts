export interface PanelViewport {
  width: number
  height: number
}

export interface TriggerRect {
  top: number
  bottom: number
  left: number
  right: number
}

export type PanelPlacement = 'above' | 'below'

export interface PanelPosition {
  placement: PanelPlacement
  left: number
  top?: number
  bottom?: number
  width: number
  maxHeight: number
}

const MARGIN = 12
const GAP = 8
const MAX_WIDTH = 408
const MAX_HEIGHT = 560
const PREFERRED_ABOVE = 260

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value))
}

/**
 * Position the detail panel relative to its composer-dock trigger. The panel
 * prefers the larger of the spaces above and below the trigger, clamps its
 * horizontal offset to a 12px viewport margin, and returns a height budget so
 * the panel can scroll instead of leaving the viewport.
 */
export function placePanel(viewport: PanelViewport, trigger: TriggerRect): PanelPosition {
  const width = Math.max(0, Math.min(MAX_WIDTH, viewport.width - MARGIN * 2))
  const maximumLeft = Math.max(MARGIN, viewport.width - MARGIN - width)
  const left = clamp(trigger.left, MARGIN, maximumLeft)
  const spaceAbove = trigger.top - GAP - MARGIN
  const spaceBelow = viewport.height - trigger.bottom - GAP - MARGIN
  const placement: PanelPlacement = spaceAbove >= PREFERRED_ABOVE || spaceAbove >= spaceBelow
    ? 'above'
    : 'below'
  const available = placement === 'above' ? spaceAbove : spaceBelow
  const maxHeight = Math.max(0, Math.min(MAX_HEIGHT, available))

  if (placement === 'above') {
    return {
      placement,
      left,
      bottom: viewport.height - trigger.top + GAP,
      width,
      maxHeight,
    }
  }
  return {
    placement,
    left,
    top: trigger.bottom + GAP,
    width,
    maxHeight,
  }
}
