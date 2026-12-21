import { describe, expect, it } from 'vitest'
import type { Message } from '../../chat/api/messages'
import {
  DEFAULT_NOTIFY_SETTINGS,
  isActive,
  isMutedNow,
  mentionKindOf,
  muteDecision,
  resolveScope,
  settingsSummary,
  type NotifySettings,
  type ResolvedScope
} from './notificationMute'

const NOW = Date.parse('2026-10-25T12:00:00Z')

const settings = (over: Partial<NotifySettings> = {}): NotifySettings => ({
  ...DEFAULT_NOTIFY_SETTINGS,
  ...over
})

const msg = (over: Partial<Message> = {}): Message =>
  ({
    id: 'm1',
    author_id: 'ana',
    channel_id: 'c1',
    content: 'oi',
    created_at: '',
    ...over
  }) as Message

const me = { id: 'eu', username: 'eu' }

describe('isMutedNow', () => {
  it('sem preferência ou sem mute não silencia', () => {
    expect(isMutedNow(undefined, NOW)).toBe(false)
    expect(isMutedNow(settings(), NOW)).toBe(false)
  })

  it('até reativar silencia sempre', () => {
    expect(isMutedNow(settings({ muted: true }), NOW)).toBe(true)
  })

  it('respeita o prazo e expira sozinho', () => {
    const until = '2026-10-25T12:15:00Z'
    expect(isMutedNow(settings({ muted: true, muted_until: until }), NOW)).toBe(true)
    expect(isMutedNow(settings({ muted: true, muted_until: until }), NOW + 15 * 60_000)).toBe(false)
  })
})

describe('isActive', () => {
  it('prazo vencido sem outra mudança não está ativo', () => {
    expect(isActive(settings({ muted: true, muted_until: '2026-10-25T11:00:00Z' }), NOW)).toBe(
      false
    )
  })

  it('nível diferente de all ou suprimir @everyone contam', () => {
    expect(isActive(settings({ level: 'mentions' }), NOW)).toBe(true)
    expect(isActive(settings({ suppress_everyone: true }), NOW)).toBe(true)
  })
})

describe('resolveScope', () => {
  it('silenciar o servidor vale para todos os canais', () => {
    expect(resolveScope(settings({ muted: true }), undefined, NOW).muted).toBe(true)
  })

  it('silenciar só o canal vale mesmo com servidor normal', () => {
    expect(resolveScope(settings(), settings({ muted: true }), NOW).muted).toBe(true)
  })

  it('o nível do canal manda; all herda o do servidor', () => {
    expect(resolveScope(settings({ level: 'mentions' }), settings({ level: 'nothing' }), NOW).level).toBe(
      'nothing'
    )
    expect(resolveScope(settings({ level: 'mentions' }), settings(), NOW).level).toBe('mentions')
    expect(resolveScope(undefined, undefined, NOW).level).toBe('all')
  })

  it('suprimir @everyone vem do servidor', () => {
    expect(resolveScope(settings({ suppress_everyone: true }), undefined, NOW).suppressEveryone).toBe(
      true
    )
  })
})

describe('mentionKindOf', () => {
  it('@nick numa encaminhada não é menção (só a original citava)', () => {
    const forwarded_from = { message_id: 'm0', author_id: 'bia', author_name: 'Bia', created_at: '' }
    expect(mentionKindOf(msg({ content: 'oi @eu', forwarded_from }), me).direct).toBe(false)
  })

  it('@nick e resposta são diretas', () => {
    expect(mentionKindOf(msg({ content: 'oi @eu' }), me).direct).toBe(true)
    expect(
      mentionKindOf(msg({ reply_to: { author_id: 'eu' } as Message['reply_to'] }), me).direct
    ).toBe(true)
  })

  it('@all vale e @here não pinga ausente', () => {
    expect(mentionKindOf(msg({ mention_everyone: 'all' }), me).everyone).toBe(true)
    expect(
      mentionKindOf(msg({ mention_everyone: 'here' }), { ...me, status: 'idle' }).everyone
    ).toBe(false)
  })

  it('mensagem minha não me menciona', () => {
    expect(mentionKindOf(msg({ author_id: 'eu', content: '@eu' }), me)).toEqual({
      direct: false,
      role: false,
      everyone: false
    })
  })
})

describe('settingsSummary', () => {
  it('junta o que foge do padrão, na ordem da tela', () => {
    expect(settingsSummary(settings(), NOW)).toBe('')
    expect(settingsSummary(settings({ muted: true }), NOW)).toBe('Silenciado')
    expect(settingsSummary(settings({ level: 'mentions' }), NOW)).toBe('Só @menções')
    expect(settingsSummary(settings({ level: 'nothing' }), NOW)).toBe('Nada')
    expect(
      settingsSummary(
        settings({ muted: true, level: 'mentions', suppress_everyone: true, suppress_roles: true }),
        NOW
      )
    ).toBe('Silenciado · Só @menções · Ignora @all e @here · Ignora menções de cargo')
  })

  it('silêncio com prazo vencido não aparece', () => {
    const past = new Date(NOW - 1000).toISOString()
    expect(settingsSummary(settings({ muted: true, muted_until: past, suppress_roles: true }), NOW)).toBe(
      'Ignora menções de cargo'
    )
  })
})

describe('mentionKindOf com cargo', () => {
  const pinged = [{ id: 'r1', handle: 'suporte' }]

  it('cargo pingado que eu tenho me alcança pelo cargo', () => {
    const kind = mentionKindOf(msg({ content: '@suporte', mention_roles: pinged }), me, ['r1'])
    expect(kind).toEqual({ direct: false, role: true, everyone: false })
  })

  it('sem o cargo (ou sem saber os meus cargos) não me alcança', () => {
    const message = msg({ content: '@suporte', mention_roles: pinged })
    expect(mentionKindOf(message, me, ['outro']).role).toBe(false)
    expect(mentionKindOf(message, me).role).toBe(false)
  })

  it('cargo pingado com o meu nick é o cargo, não menção direta', () => {
    const message = msg({ content: '@eu', mention_roles: [{ id: 'r9', handle: 'eu' }] })
    expect(mentionKindOf(message, me, [])).toEqual({ direct: false, role: false, everyone: false })
  })
})

describe('ignorar menções de cargo', () => {
  const scope = (over: Partial<ResolvedScope> = {}): ResolvedScope => ({
    muted: false,
    level: 'all',
    suppressEveryone: false,
    suppressRoles: false,
    ...over
  })
  const role = { direct: false, role: true, everyone: false }

  it('menção de cargo avisa e vira selo, como a direta', () => {
    expect(muteDecision(scope(), role)).toEqual({ notify: true, unread: true, mention: true })
    expect(muteDecision(scope({ level: 'mentions' }), role).notify).toBe(true)
  })

  it('com "ignorar menções de cargo" não avisa nem vira selo', () => {
    expect(muteDecision(scope({ suppressRoles: true }), role)).toEqual({
      notify: false,
      unread: true,
      mention: false
    })
  })

  it('ignorar cargo não corta a menção direta nem o @all, e vice-versa', () => {
    const both = scope({ suppressRoles: true })
    expect(muteDecision(both, { direct: true, role: true, everyone: false }).mention).toBe(true)
    expect(muteDecision(both, { direct: false, role: true, everyone: true }).mention).toBe(true)
    expect(muteDecision(scope({ suppressEveryone: true }), role).mention).toBe(true)
  })

  it('a preferência é do servidor', () => {
    const server = settings({ suppress_roles: true })
    expect(resolveScope(server, undefined, NOW).suppressRoles).toBe(true)
    expect(resolveScope(undefined, settings({ suppress_roles: true }), NOW).suppressRoles).toBe(false)
    expect(isActive(server, NOW)).toBe(true)
  })
})

describe('muteDecision', () => {
  const scope = (over: Partial<ResolvedScope> = {}): ResolvedScope => ({
    muted: false,
    level: 'all',
    suppressEveryone: false,
    suppressRoles: false,
    ...over
  })
  const none = { direct: false, role: false, everyone: false }
  const direct = { direct: true, role: false, everyone: false }
  const everyone = { direct: false, role: false, everyone: true }

  it('padrão: não lida sempre, aviso só com menção', () => {
    expect(muteDecision(scope(), none)).toEqual({ notify: false, unread: true, mention: false })
    expect(muteDecision(scope(), direct)).toEqual({ notify: true, unread: true, mention: true })
  })

  it('silenciado: sem aviso nem não lida, menção direta ainda vira selo', () => {
    expect(muteDecision(scope({ muted: true }), none)).toEqual({
      notify: false,
      unread: false,
      mention: false
    })
    expect(muteDecision(scope({ muted: true }), direct)).toEqual({
      notify: false,
      unread: false,
      mention: true
    })
  })

  it('só menções: avisa só quem me chamou e não conta não lida', () => {
    expect(muteDecision(scope({ level: 'mentions' }), none)).toEqual({
      notify: false,
      unread: false,
      mention: false
    })
    expect(muteDecision(scope({ level: 'mentions' }), direct).notify).toBe(true)
  })

  it('nada: nem menção direta aparece', () => {
    expect(muteDecision(scope({ level: 'nothing' }), direct)).toEqual({
      notify: false,
      unread: false,
      mention: false
    })
  })

  it('suprimir @everyone corta o @all mas não a menção direta', () => {
    const s = scope({ suppressEveryone: true })
    expect(muteDecision(s, everyone).mention).toBe(false)
    expect(muteDecision(s, everyone).notify).toBe(false)
    expect(muteDecision(s, direct).notify).toBe(true)
  })
})

describe('tópico: ele, depois o canal pai, depois o servidor', () => {
  const s = (extra: Partial<NotifySettings> = {}): NotifySettings => ({
    ...DEFAULT_NOTIFY_SETTINGS,
    ...extra
  })
  const none = { direct: false, role: false, everyone: false }

  it('o nível mais perto da mensagem manda', () => {
    const level = (topic?: NotifySettings, parent?: NotifySettings, server?: NotifySettings): string =>
      resolveScope(server, topic, 0, parent).level
    expect(level(s({ level: 'mentions' }), s({ level: 'nothing' }), s())).toBe('mentions')
    expect(level(s(), s({ level: 'nothing' }), s({ level: 'mentions' }))).toBe('nothing')
    expect(level(undefined, undefined, s({ level: 'mentions' }))).toBe('mentions')
  })

  it('canal pai silenciado silencia o tópico', () => {
    expect(resolveScope(undefined, undefined, 0, s({ muted: true })).muted).toBe(true)
  })

  it('quem participa é avisado sem menção; "só menções" e silenciado seguram', () => {
    const decide = (settings: NotifySettings): boolean =>
      muteDecision(resolveScope(undefined, settings, 0), none, true).notify
    expect(decide(s())).toBe(true)
    expect(decide(s({ level: 'mentions' }))).toBe(false)
    expect(decide(s({ muted: true }))).toBe(false)
  })
})
