import { COPIED_MS, copiedFlash } from './copiado'

beforeEach(() => jest.useFakeTimers())
afterEach(() => jest.useRealTimers())

describe('copiedFlash (o "Copiado" dos botões de copiar)', () => {
  it('copiou: marca o botão e volta ao rótulo depois de ~2 s', async () => {
    const onChange = jest.fn()
    const flash = copiedFlash(onChange, async () => true)

    await flash.copy('valor', '0.0123')
    expect(onChange).toHaveBeenLastCalledWith('valor')

    jest.advanceTimersByTime(COPIED_MS - 1)
    expect(onChange).toHaveBeenLastCalledWith('valor')
    jest.advanceTimersByTime(1)
    expect(onChange).toHaveBeenLastCalledWith(null)
  })

  it('não copiou: nada muda', async () => {
    const onChange = jest.fn()
    await copiedFlash(onChange, async () => false).copy('valor', 'x')
    jest.advanceTimersByTime(COPIED_MS)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('copiar o outro antes de voltar: só o último fica marcado, pelo tempo inteiro', async () => {
    const onChange = jest.fn()
    const copy = jest.fn(async (_text: string) => true)
    const flash = copiedFlash(onChange, copy)

    await flash.copy('valor', '0.0123')
    jest.advanceTimersByTime(COPIED_MS - 500)
    await flash.copy('endereco', 'bc1q')
    expect(copy).toHaveBeenLastCalledWith('bc1q')
    expect(onChange).toHaveBeenLastCalledWith('endereco')

    jest.advanceTimersByTime(500)
    expect(onChange).toHaveBeenLastCalledWith('endereco')
    jest.advanceTimersByTime(COPIED_MS)
    expect(onChange).toHaveBeenLastCalledWith(null)
  })

  it('dispose (desmontou): não volta depois', async () => {
    const onChange = jest.fn()
    const flash = copiedFlash(onChange, async () => true)
    await flash.copy('valor', 'x')
    flash.dispose()
    jest.advanceTimersByTime(COPIED_MS)
    expect(onChange).toHaveBeenCalledTimes(1)
  })
})
