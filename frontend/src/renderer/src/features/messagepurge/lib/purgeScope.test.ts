import { describe, expect, it } from 'vitest'
import {
  SINCE_OPTIONS,
  WHERE_OPTIONS,
  confirmLabel,
  countLabel,
  countSentence,
  doneToast,
  isScopeComplete,
  needsTarget,
  progressText,
  scopeQuery
} from './purgeScope'

describe('opções da janela', () => {
  it('onde e de quando com os textos aprovados', () => {
    expect(WHERE_OPTIONS.map((o) => o.label)).toEqual(['Tudo', 'Todas as DMs', 'Uma DM', 'Um servidor'])
    expect(SINCE_OPTIONS.map((o) => o.label)).toEqual(['Última hora', '24 horas', '7 dias', '30 dias', 'Desde sempre'])
  })

  it('só "Uma DM" e "Um servidor" pedem o alvo', () => {
    expect(needsTarget('dm')).toBe(true)
    expect(needsTarget('server')).toBe(true)
    expect(needsTarget('all')).toBe(false)
    expect(isScopeComplete({ where: 'dm', since: 'all' })).toBe(false)
    expect(isScopeComplete({ where: 'dm', targetId: 'x', since: 'all' })).toBe(true)
    expect(isScopeComplete({ where: 'dms', since: '7d' })).toBe(true)
  })

  it('monta a query sem alvo quando não precisa', () => {
    expect(scopeQuery({ where: 'server', targetId: 'x', since: '7d' })).toBe('where=server&target_id=x&since=7d')
    expect(scopeQuery({ where: 'all', targetId: 'x', since: 'all' })).toBe('where=all&since=all')
  })
})

describe('textos com número', () => {
  it('plural com milhar pt-BR', () => {
    expect(countLabel(4500)).toBe('4.500 mensagens')
    expect(confirmLabel(312)).toBe('Apagar 312 mensagens')
    expect(doneToast(312)).toBe('Pronto, 312 mensagens apagadas.')
    expect(countSentence(312)).toBe('serão apagadas, com os anexos. Elas somem para todo mundo e não dá para desfazer.')
  })

  it('singular', () => {
    expect(countLabel(1)).toBe('1 mensagem')
    expect(confirmLabel(1)).toBe('Apagar 1 mensagem')
    expect(doneToast(1)).toBe('Pronto, 1 mensagem apagada.')
    expect(countSentence(1)).toBe('será apagada, com os anexos. Ela some para todo mundo e não dá para desfazer.')
  })

  it('progresso com e sem o total', () => {
    expect(progressText(192, 312)).toBe('120 de 312')
    expect(progressText(1192, undefined)).toBe('faltam 1.192')
  })
})
