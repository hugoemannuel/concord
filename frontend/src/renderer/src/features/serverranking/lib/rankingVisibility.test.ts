import { describe, expect, it, vi } from 'vitest'
import { previewOf, saveVisibility } from './rankingVisibility'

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

describe('previewOf', () => {
  it('nome, ícone, nível e XP do servidor', () => {
    expect(previewOf({ name: 'Salinha', icon_url: '/i.png' }, { level: 12, xp: 18430 })).toEqual({
      serverName: 'Salinha',
      iconUrl: '/i.png',
      level: 12,
      xp: 18430
    })
  })

  it('sem ícone e sem nível carregado: inicial, nível 1 e 0 XP', () => {
    expect(previewOf({ name: 'S' }, undefined)).toEqual({ serverName: 'S', iconUrl: null, level: 1, xp: 0 })
  })
})
