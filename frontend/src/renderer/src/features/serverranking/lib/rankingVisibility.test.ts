import { describe, expect, it, vi } from 'vitest'
import { saveVisibility } from './rankingVisibility'

describe('saveVisibility', () => {
  it('devolve o valor que o servidor gravou', async () => {
    const save = vi.fn().mockResolvedValue({ show: false })
    const onError = vi.fn()
    expect(await saveVisibility(true, false, save, onError)).toBe(false)
    expect(save).toHaveBeenCalledWith(false)
    expect(onError).not.toHaveBeenCalled()
  })

  it('erro volta ao valor de antes e avisa', async () => {
    const save = vi.fn().mockRejectedValue(new Error('403'))
    const onError = vi.fn()
    expect(await saveVisibility(true, false, save, onError)).toBe(true)
    expect(onError).toHaveBeenCalledWith('Não foi possível salvar. Tente de novo.')
  })
})
