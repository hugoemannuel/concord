/** Quanto cada seta anda a divisória do mosaico, em px. */
export const DIVIDER_STEP_PX = 24

const KEYS: Record<'row' | 'column', Record<string, number>> = {
  row: { ArrowLeft: -DIVIDER_STEP_PX, ArrowRight: DIVIDER_STEP_PX },
  column: { ArrowUp: -DIVIDER_STEP_PX, ArrowDown: DIVIDER_STEP_PX }
}

/** Deslocamento da divisória para a tecla, ou null se a tecla não é com ela. */
export const dividerKeyDelta = (key: string, direction: 'row' | 'column'): number | null =>
  KEYS[direction][key] ?? null
