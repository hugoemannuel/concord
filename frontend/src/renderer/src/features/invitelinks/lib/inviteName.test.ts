import { describe, expect, it } from 'vitest'
import type { InviteName } from '../api/inviteLinks'
import { isInviteName, nameStatus, retryLabel, toInviteName } from './inviteName'

const NOW = new Date('2026-12-21T12:00:00').getTime()
const saved = (patch: Partial<InviteName> = {}): InviteName => ({ name: '', changes_left: 5, ...patch })

describe('toInviteName', () => {
  it.each([
    ['Turma da Bia', 'turma-da-bia'],
    ['  Família  São João ', 'familia-sao-joao-'],
    ['a__b--c', 'a-b-c'],
    ['---turma', 'turma'],
    ['turma!@#/bia', 'turmabia'],
    ['Turma & Bia', 'turma-bia'],
    ['Jogos | BR', 'jogos-br'],
    ['turma-', 'turma-'],
    ['x'.repeat(40), 'x'.repeat(25)],
    ['🎮', '']
  ])('%s vira %s', (typed, want) => {
    expect(toInviteName(typed)).toBe(want)
  })
})

describe('isInviteName', () => {
  it('aceita o formato do link e recusa o resto', () => {
    for (const ok of ['abc', 'turma-da-bia', '2026', 'a'.repeat(25)]) expect(isInviteName(ok), ok).toBe(true)
    for (const bad of ['', 'ab', 'a-b', 'turma-', '-turma', 'a--bc', 'Turma', 'a'.repeat(26)])
      expect(isInviteName(bad), bad).toBe(false)
  })
})

describe('nameStatus', () => {
  const status = (draft: string, s: InviteName, check: Parameters<typeof nameStatus>[2] = null) =>
    nameStatus(draft, s, check, NOW)

  it('nada mudou: não há o que salvar', () => {
    expect(status('turma', saved({ name: 'turma' }))).toMatchObject({ canSave: false, text: 'Este é o link do servidor agora.' })
    expect(status('', saved())).toMatchObject({ canSave: false, tone: 'muted' })
  })

  it('só salva com o nome conferido e livre', () => {
    expect(status('turma', saved())).toMatchObject({ canSave: false, text: 'Conferindo…' })
    expect(status('turma', saved(), { name: 'turma', available: true })).toMatchObject({ canSave: true, tone: 'success' })
    // A resposta é do que estava digitado antes.
    expect(status('turma', saved(), { name: 'turm', available: true })).toMatchObject({ canSave: false })
  })

  it('diz por que não dá', () => {
    expect(status('turma', saved(), { name: 'turma', available: false, reason: 'taken' }).text).toBe('Esse nome já está em uso.')
    expect(status('admin', saved(), { name: 'admin', available: false, reason: 'reserved' }).text).toContain('reservado')
    expect(status('ab', saved()).text).toContain('3 a 25')
  })

  it('sem conseguir conferir, deixa salvar (o servidor confere)', () => {
    expect(status('turma', saved(), 'failed')).toMatchObject({ canSave: true, tone: 'muted' })
  })

  it('no limite do dia, diz quando volta', () => {
    const s = saved({ name: 'velho', changes_left: 0, retry_at: '2026-12-22T09:30:00' })
    expect(status('novo-nome', s, { name: 'novo-nome', available: true })).toEqual({
      tone: 'danger',
      canSave: false,
      text: 'Este servidor já trocou o link vezes demais. Dá para trocar de novo amanhã às 09:30.'
    })
    expect(status('novo-nome', saved({ changes_left: 0 })).text).toBe('Este servidor já trocou o link vezes demais.')
  })

  it('hoje ou amanhã', () => {
    expect(retryLabel('2026-12-21T23:05:00', NOW)).toBe('hoje às 23:05')
  })
})
