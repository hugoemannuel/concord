import { describe, expect, it, vi } from 'vitest'
import { create } from 'zustand'
import { watchSignals } from './signalWatcher'
import type { UsageSignal } from './usageSignals'

const useStore = create<{ open: boolean; other: number }>()(() => ({ open: false, other: 0 }))

function setup(kind: UsageSignal['kind']): { count: ReturnType<typeof vi.fn>; watcher: ReturnType<typeof watchSignals> } {
  useStore.setState({ open: false, other: 0 })
  const count = vi.fn()
  const watcher = watchSignals([{ feature: 'camera', stores: [useStore], on: () => useStore.getState().open, kind }], count)
  return { count, watcher }
}

describe('watchSignals', () => {
  it('ato: conta cada vez que liga, não cada mudança do store', () => {
    const { count, watcher } = setup('ato')
    useStore.setState({ open: true })
    useStore.setState({ other: 1 })
    useStore.setState({ open: false })
    useStore.setState({ open: true })
    expect(count.mock.calls).toEqual([['camera'], ['camera']])
    watcher.stop()
    useStore.setState({ open: false })
    useStore.setState({ open: true })
    expect(count).toHaveBeenCalledTimes(2)
  })

  it('ato que já estava ligado quando a contagem começou conta uma vez', () => {
    useStore.setState({ open: true })
    const count = vi.fn()
    watchSignals([{ feature: 'camera', stores: [useStore], on: () => useStore.getState().open, kind: 'ato' }], count)
    expect(count).toHaveBeenCalledTimes(1)
  })

  it('estado: uma vez por dia e só quando a pessoa mexe no app', () => {
    const { count, watcher } = setup('estado')
    useStore.setState({ open: true })
    expect(count).not.toHaveBeenCalled() // app aberto sozinho na bandeja não é uso
    watcher.activeMinute('2026-12-26')
    watcher.activeMinute('2026-12-26')
    expect(count).toHaveBeenCalledTimes(1)
    watcher.activeMinute('2026-12-27')
    expect(count).toHaveBeenCalledTimes(2)
  })

  it('estado que desligou antes de a pessoa voltar ao app ainda conta (jogou com o app atrás)', () => {
    const { count, watcher } = setup('estado')
    useStore.setState({ open: true })
    useStore.setState({ open: false })
    watcher.activeMinute('2026-12-26')
    watcher.activeMinute('2026-12-27')
    expect(count).toHaveBeenCalledTimes(1)
  })
})
