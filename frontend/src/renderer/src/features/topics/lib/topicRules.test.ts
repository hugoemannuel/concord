import { describe, expect, it } from 'vitest'
import { Perm } from '../../servers/lib/permissions'
import { topicFixture as topic } from './topicFixture'
import { canCreateTopicIn, lockedReason, topicAbilities, topicCountLabel, topicErrorText, topicPerms } from './topicRules'

const MEMBER = Perm.VIEW_CHANNEL | Perm.SEND_MESSAGES | Perm.ATTACH_FILES | Perm.ADD_REACTIONS | Perm.CONNECT
const MOD = MEMBER | Perm.MANAGE_MESSAGES

describe('topicPerms', () => {
  it('são as do canal pai, sem entrar em voz', () => {
    expect(topicPerms(MEMBER, false)).toBe(MEMBER & ~Perm.CONNECT)
  })

  it('fechado pela moderação: não escreve, não anexa nem reage', () => {
    expect(topicPerms(MEMBER, true)).toBe(Perm.VIEW_CHANNEL)
  })

  it('quem modera escreve no fechado', () => {
    expect(topicPerms(MOD, true)).toBe(MOD & ~Perm.CONNECT)
  })
})

describe('topicAbilities', () => {
  it.each([
    ['quem criou', 'ana', MEMBER, false, { edit: true, moderate: false }],
    ['quem criou, mas a moderação fechou', 'ana', MEMBER, true, { edit: false, moderate: false }],
    ['outra pessoa', 'bia', MEMBER, false, { edit: false, moderate: false }],
    ['moderação', 'bia', MOD, true, { edit: true, moderate: true }],
    ['quem criou e não escreve mais no canal', 'ana', Perm.VIEW_CHANNEL, false, { edit: false, moderate: false }],
    ['quem criou e perdeu o canal', 'ana', 0, false, { edit: false, moderate: false }]
  ])('%s', (_, me, perms, locked, want) => {
    expect(topicAbilities(topic({ locked }), me, perms)).toEqual(want)
  })
})

describe('canCreateTopicIn', () => {
  it.each([
    ['canal de texto', { type: 'text' as const }, MEMBER, true],
    ['tipo ausente é texto', {}, MEMBER, true],
    ['sem escrever', { type: 'text' as const }, Perm.VIEW_CHANNEL, false],
    ['canal de sistema', { type: 'text' as const, is_system: true }, MEMBER, false],
    ['voz', { type: 'voice' as const }, MEMBER, false],
    ['fórum', { type: 'forum' as const }, MEMBER, false],
    ['fora da lista de canais (um tópico)', undefined, MEMBER, false]
  ])('%s', (_, channel, perms, want) => {
    expect(canCreateTopicIn(channel, perms)).toBe(want)
  })
})

describe('textos', () => {
  it('aviso no lugar do campo só para quem não modera', () => {
    expect(lockedReason(topic({ locked: true }), false, false)).toBe(
      'Este tópico foi fechado pela moderação. Só ela pode escrever aqui.'
    )
    expect(lockedReason(topic({ locked: true }), false, true)).toContain('Este post')
    expect(lockedReason(topic({ locked: true }), true, false)).toBeUndefined()
    expect(lockedReason(topic(), false, false)).toBeUndefined()
  })

  it('contagem no singular, no plural e com milhar', () => {
    expect(topicCountLabel(1)).toBe('1 mensagem')
    expect(topicCountLabel(0)).toBe('0 mensagens')
    expect(topicCountLabel(1200)).toBe('1.200 mensagens')
  })

  it('erro conhecido em português; o resto cai no geral', () => {
    expect(topicErrorText({ code: 'topic_locked' }, 'x')).toBe('Este tópico foi fechado pela moderação.')
    expect(topicErrorText({ code: 'missing_permission' }, 'x')).toBe('Você não tem permissão para isso.')
    expect(topicErrorText({}, 'Falhou.')).toBe('Falhou.')
  })
})
