import { describe, expect, it } from 'vitest'
import { Perm, type Role } from '../../servers/lib/permissions'
import type { ConfigQuestion } from '../api/boasVindas'
import { draftProblem, isDirty, moveAt, mustAskAgain, newQuestion, offerableRoles, removeAt, replaceAt, toDraft, type WelcomeDraft } from './draft'

const draft = (over: Partial<WelcomeDraft> = {}): WelcomeDraft => ({
  enabled: true,
  message: 'Oi',
  channel_ids: [],
  rules: [],
  questions: [],
  ...over
})
const question = (over: Partial<ConfigQuestion> = {}): ConfigQuestion => ({
  id: 'q',
  text: 'Joga?',
  multiple: false,
  required: false,
  options: [{ id: 'o', text: 'Sim', role_ids: [] }],
  ...over
})

describe('listas do rascunho', () => {
  it('troca, tira e move', () => {
    expect(replaceAt(['a', 'b'], 1, 'c')).toEqual(['a', 'c'])
    expect(removeAt(['a', 'b'], 0)).toEqual(['b'])
    expect(moveAt(['a', 'b', 'c'], 2, -1)).toEqual(['a', 'c', 'b'])
    expect(moveAt(['a', 'b'], 1, 1)).toEqual(['a', 'b'])
    expect(moveAt(['a', 'b'], 0, -1)).toEqual(['a', 'b'])
  })
})

describe('draftProblem', () => {
  it('diz o que falta', () => {
    expect(draftProblem(draft())).toBeNull()
    expect(draftProblem(draft({ message: ' ' }))).toMatch(/antes de ligar/)
    expect(draftProblem(draft({ message: '', enabled: false }))).toBeNull()
    expect(draftProblem(draft({ rules: ['a', ''] }))).toMatch(/cada regra/)
    expect(draftProblem(draft({ questions: [question(), question({ text: '' })] }))).toMatch(/cada pergunta/)
    expect(draftProblem(draft({ questions: [question({ options: [] })] }))).toMatch(/pelo menos uma resposta/)
    expect(draftProblem(draft({ questions: [newQuestion()] }))).toMatch(/cada pergunta/)
    expect(draftProblem(draft({ questions: [{ ...newQuestion(), text: 'q' }] }))).toMatch(/cada resposta/)
  })
})

describe('mustAskAgain', () => {
  const saved = draft({ rules: ['a'] })
  it('só quando as regras mudam com tudo ligado', () => {
    expect(mustAskAgain(saved, draft({ rules: ['a', 'b'] }))).toBe(true)
    expect(mustAskAgain(saved, draft({ rules: ['a'], message: 'outra' }))).toBe(false)
    expect(mustAskAgain(saved, draft({ rules: [] }))).toBe(false)
    expect(mustAskAgain(saved, draft({ rules: ['b'], enabled: false }))).toBe(false)
    expect(mustAskAgain(draft({ enabled: false, rules: ['a'] }), draft({ rules: ['b'] }))).toBe(false)
  })
})

it('toDraft leva só o que se edita', () => {
  const d = toDraft({ ...draft(), rules_version: 3, role_problems: {} })
  expect(isDirty(d, draft())).toBe(false)
  expect(isDirty(d, draft({ message: 'x' }))).toBe(true)
})

describe('offerableRoles', () => {
  const role = (id: string, over: Partial<Role> = {}): Role => ({
    id,
    server_id: 's',
    name: id,
    color: null,
    position: 1,
    permissions: 0,
    hoist: false,
    is_default: false,
    ...over
  })
  it('fora: moderação (no servidor ou num canal), fixos e os que não posso dar', () => {
    const roles = [
      role('jogador', { permissions: Perm.SEND_MESSAGES }),
      role('mod', { permissions: Perm.MANAGE_MESSAGES }),
      role('porteiro'),
      role('todos', { is_default: true }),
      role('bots', { is_system: true }),
      role('acima', { position: 9 })
    ]
    const channels = [
      { overwrites: [{ target_type: 'role' as const, target_id: 'porteiro', allow: Perm.KICK_MEMBERS, deny: 0 }] },
      { overwrites: [{ target_type: 'role' as const, target_id: 'jogador', allow: Perm.VIEW_CHANNEL, deny: 0 }] },
      {}
    ]
    const ids = offerableRoles(roles, { channels, canGive: (r) => r.position < 5 }).map((r) => r.id)
    expect(ids).toEqual(['jogador'])
  })
})
