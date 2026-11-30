import { describe, expect, it } from 'vitest'
import { planGlobal } from './globalPlan'

describe('planGlobal (quem cuida de cada atalho global)', () => {
  it('com Ctrl/Alt/Super: globalShortcut do sistema (como antes)', () => {
    const plan = planGlobal([
      { id: 'toggleMute', binding: 'Ctrl+Shift+M' },
      { id: 'toggleDeafen', binding: 'Alt+F2' }
    ])
    expect(plan.accelerators).toEqual([
      { id: 'toggleMute', accelerator: 'CommandOrControl+Shift+M' },
      { id: 'toggleDeafen', accelerator: 'Alt+F2' }
    ])
    expect(plan.keys).toEqual([])
    expect(plan.mouse.size).toBe(0)
  })

  it('tecla sozinha ou só com Shift: hook (não engole a tecla dos outros programas)', () => {
    const plan = planGlobal([
      { id: 'toggleMute', binding: 'Delete' },
      { id: 'toggleDeafen', binding: 'Shift+PageDown' }
    ])
    expect(plan.accelerators).toEqual([])
    expect(plan.keys).toEqual([
      { id: 'toggleMute', binding: 'Delete' },
      { id: 'toggleDeafen', binding: 'Shift+PageDown' }
    ])
  })

  it('combinação com tecla que o accelerator não representa: hook', () => {
    const plan = planGlobal([{ id: 'toggleMute', binding: 'Ctrl+Pause' }])
    expect(plan.keys).toEqual([{ id: 'toggleMute', binding: 'Ctrl+Pause' }])
  })

  it('botão do mouse: hook de mouse, pelo botão do DOM', () => {
    const plan = planGlobal([{ id: 'toggleMute', binding: 'Mouse3' }])
    expect([...plan.mouse]).toEqual([[3, 'toggleMute']])
  })
})
