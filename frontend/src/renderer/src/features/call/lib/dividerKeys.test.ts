import { describe, expect, it } from 'vitest'
import { DIVIDER_STEP_PX, dividerKeyDelta } from './dividerKeys'

describe('dividerKeyDelta', () => {
  it('lado a lado, ← e → movem; empilhado, ↑ e ↓', () => {
    expect(dividerKeyDelta('ArrowRight', 'row')).toBe(DIVIDER_STEP_PX)
    expect(dividerKeyDelta('ArrowLeft', 'row')).toBe(-DIVIDER_STEP_PX)
    expect(dividerKeyDelta('ArrowDown', 'column')).toBe(DIVIDER_STEP_PX)
    expect(dividerKeyDelta('ArrowUp', 'column')).toBe(-DIVIDER_STEP_PX)
  })
  it('seta do outro sentido e outras teclas não são com ela', () => {
    expect(dividerKeyDelta('ArrowUp', 'row')).toBeNull()
    expect(dividerKeyDelta('ArrowLeft', 'column')).toBeNull()
    expect(dividerKeyDelta('Escape', 'row')).toBeNull()
  })
})
