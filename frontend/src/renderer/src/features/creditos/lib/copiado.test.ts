import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { COPIED_MS, copiedFlash } from './copiado'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('copiedFlash (o "Copiado" dos botões de copiar)', () => {
  it('copiou: marca o botão e volta ao rótulo depois de ~2 s', async () => {
    const onChange = vi.fn()
    const flash = copiedFlash(onChange, async () => true)

    await flash.copy('valor', '0.0123')
    expect(onChange).toHaveBeenLastCalledWith('valor')

    vi.advanceTimersByTime(COPIED_MS - 1)
    expect(onChange).toHaveBeenLastCalledWith('valor')
    vi.advanceTimersByTime(1)
    expect(onChange).toHaveBeenLastCalledWith(null)
  })

  it('não copiou: nada muda', async () => {
    const onChange = vi.fn()
    await copiedFlash(onChange, async () => false).copy('valor', 'x')
    vi.advanceTimersByTime(COPIED_MS)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('copiar o outro antes de voltar: só o último fica marcado, pelo tempo inteiro', async () => {
    const onChange = vi.fn()
    const copy = vi.fn<(text: string) => Promise<boolean>>(async () => true)
    const flash = copiedFlash(onChange, copy)

    await flash.copy('valor', '0.0123')
    vi.advanceTimersByTime(COPIED_MS - 500)
    await flash.copy('endereco', 'bc1q')
    expect(copy).toHaveBeenLastCalledWith('bc1q')
    expect(onChange).toHaveBeenLastCalledWith('endereco')

    vi.advanceTimersByTime(500)
    expect(onChange).toHaveBeenLastCalledWith('endereco')
    vi.advanceTimersByTime(COPIED_MS)
    expect(onChange).toHaveBeenLastCalledWith(null)
  })

  it('dispose (desmontou): não volta depois', async () => {
    const onChange = vi.fn()
    const flash = copiedFlash(onChange, async () => true)
    await flash.copy('valor', 'x')
    flash.dispose()
    vi.advanceTimersByTime(COPIED_MS)
    expect(onChange).toHaveBeenCalledTimes(1)
  })
})
