import { describe, expect, it } from 'vitest'
import { canSubmit, initialView, selectWhere, targetLabel, type PurgeFormState } from './purgeForm'

const pronto: PurgeFormState = {
  scope: { where: 'all', since: 'all' },
  password: 'segredo',
  confirmed: true,
  count: 312
}

describe('formulário da limpeza', () => {
  it('só envia com alcance completo, contagem, senha e a caixa marcada', () => {
    expect(canSubmit(pronto, false)).toBe(true)
    expect(canSubmit(pronto, true)).toBe(false)
    expect(canSubmit({ ...pronto, count: 0 }, false)).toBe(false)
    expect(canSubmit({ ...pronto, count: null }, false)).toBe(false)
    expect(canSubmit({ ...pronto, password: '' }, false)).toBe(false)
    expect(canSubmit({ ...pronto, confirmed: false }, false)).toBe(false)
    expect(canSubmit({ ...pronto, scope: { where: 'server', since: 'all' } }, false)).toBe(false)
  })

  it('trocar "onde" limpa o alvo escolhido', () => {
    expect(selectWhere({ where: 'server', targetId: 's1', since: '7d' }, 'dm')).toEqual({ where: 'dm', since: '7d' })
  })

  it('abre no progresso se já houver limpeza', () => {
    expect(initialView({ remaining: 3 })).toBe('progress')
    expect(initialView({ remaining: 0 })).toBe('form')
  })

  it('servidor de onde saiu leva a marca', () => {
    expect(targetLabel({ id: 's', name: 'Antigo', icon_url: null, left: true })).toBe('Antigo · você saiu')
    expect(targetLabel({ id: 's', name: 'Salinha', icon_url: null })).toBe('Salinha')
  })
})
