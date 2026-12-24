import type { Message } from '../api/messages'
import { DIRECT_CHAT_PERMISSIONS } from './chatPermissions'
import { canEditMessage, canReportMessage, messageMenuGroups, QUICK_REACTIONS } from './messageMenu'

const msg = (over: Partial<Message> = {}): Message => ({ id: 'm1', author_id: 'eu', content: 'oi', created_at: '2026-12-01T10:00:00Z', ...over })
const actions = (groups: ReturnType<typeof messageMenuGroups>) => groups.map((g) => g.map((i) => i.action))
const base = { meId: 'eu', permissions: DIRECT_CHAT_PERMISSIONS, isFavorite: false }

describe('canEditMessage', () => {
  it('só a minha mensagem comum', () => {
    expect(canEditMessage(msg(), 'eu')).toBe(true)
    expect(canEditMessage(msg({ author_id: 'outro' }), 'eu')).toBe(false)
    expect(canEditMessage(msg(), undefined)).toBe(false)
  })

  it('sistema, encaminhada e figurinha sem texto não editam', () => {
    expect(canEditMessage(msg({ system_kind: 'birthday' }), 'eu')).toBe(false)
    const forwarded_from = { message_id: 'x', author_id: 'a', author_name: 'A', created_at: '' }
    expect(canEditMessage(msg({ forwarded_from }), 'eu')).toBe(false)
    expect(canEditMessage(msg({ content: '', sticker_id: 's1' }), 'eu')).toBe(false)
  })
})

describe('messageMenuGroups', () => {
  it('minha mensagem na DM: reagir, editar e responder; favoritar e copiar; excluir em vermelho', () => {
    const groups = messageMenuGroups(msg(), base)
    expect(actions(groups)).toEqual([['react', 'super-react', 'edit', 'reply', 'forward'], ['favorite', 'remind', 'copy'], ['delete']])
    expect(groups[2][0]).toEqual({ action: 'delete', label: 'Excluir mensagem', danger: true })
  })

  it('mensagem de outra pessoa sem moderação: sem editar nem excluir, mas com denunciar', () => {
    const groups = messageMenuGroups(msg({ author_id: 'outro' }), base)
    expect(actions(groups)).toEqual([['react', 'super-react', 'reply', 'forward'], ['favorite', 'remind', 'copy'], ['report']])
    expect(groups[2][0]).toEqual({ action: 'report', label: 'Denunciar mensagem', danger: true })
  })

  it('moderador no canal: fixar, excluir (moderação) e denunciar', () => {
    const permissions = { canReact: true, canModerate: true, canPin: true, canDeleteOwn: true, canMentionEveryone: false, canUseExternalEmojis: true, canCreateTopic: false }
    const groups = messageMenuGroups(msg({ author_id: 'outro' }), { ...base, permissions })
    expect(actions(groups)).toEqual([['react', 'super-react', 'reply', 'forward'], ['pin', 'favorite', 'remind', 'copy'], ['delete', 'report']])
    expect(groups[2][0].label).toBe('Excluir mensagem (moderação)')
  })

  it('fixada vira Desafixar; favorita vira Remover das favoritas', () => {
    const permissions = { canReact: true, canModerate: false, canPin: true, canDeleteOwn: true, canMentionEveryone: false, canUseExternalEmojis: true, canCreateTopic: false }
    const groups = messageMenuGroups(msg({ pinned_at: '2026-12-01T10:00:00Z' }), { ...base, permissions, isFavorite: true })
    expect(groups[1].map((i) => i.label)).toEqual(['Desafixar mensagem', 'Remover das favoritas', 'Me lembrar', 'Copiar texto'])
  })

  it('sem texto não copia; sem permissão de reagir não reage; canal de sistema não exclui', () => {
    const permissions = { canReact: false, canModerate: false, canPin: false, canDeleteOwn: false, canMentionEveryone: false, canUseExternalEmojis: true, canCreateTopic: false }
    expect(actions(messageMenuGroups(msg({ content: '', gif_url: 'g' }), { ...base, permissions }))).toEqual([['edit', 'reply', 'forward'], ['favorite', 'remind']])
  })

  it('mensagem de bot só com cartão: a reserva para app antigo não se copia', () => {
    const groups = messageMenuGroups(msg({ author_id: 'b1', content: 'Título', content_is_fallback: true }), base)
    expect(actions(groups)[1]).toEqual(['favorite', 'remind'])
  })

  it('com lembrete marcado, oferece mudar', () => {
    const labels = messageMenuGroups(msg({}), { ...base, hasReminder: true }).flat().map((i) => i.label)
    expect(labels).toContain('Mudar lembrete')
    expect(labels).not.toContain('Me lembrar')
  })

  it('as reações rápidas são as do desktop', () => {
    expect(QUICK_REACTIONS).toEqual(['👍', '❤️', '😂', '🔥'])
  })
})

describe('canReportMessage', () => {
  it('denuncia mensagem de outra pessoa ou de bot da comunidade (não própria, de sistema nem dos nossos bots)', () => {
    expect(canReportMessage(msg({ author_id: 'outro' }), 'eu')).toBe(true)
    expect(canReportMessage(msg({ author_id: 'eu' }), 'eu')).toBe(false)
    expect(canReportMessage(msg({ author_id: 'outro' }), undefined)).toBe(false)
    expect(canReportMessage(msg({ author_id: 'outro', system_kind: 'welcome' }), 'eu')).toBe(false)
    expect(canReportMessage(msg({ author_id: 'bot-music:c1' }), 'eu')).toBe(false)
    expect(canReportMessage(msg({ author_id: 'b1', author: { id: 'b1', username: 'b', display_name: 'Bot', is_bot: true } }), 'eu')).toBe(true)
    expect(canReportMessage(msg({ author_id: '53414c49-4e48-4100-8000-000000000002' }), 'eu')).toBe(false)
    expect(canReportMessage(msg({ author_id: '4d414553-5452-4f00-8000-000000000001' }), 'eu')).toBe(false)
  })

  it('tópico: criar em mensagem comum, abrir quando já existe; mensagem de sistema não cria', () => {
    const permissions = { ...DIRECT_CHAT_PERMISSIONS, canCreateTopic: true }
    const last = (over: Partial<Message>, p = permissions) => messageMenuGroups(msg(over), { ...base, permissions: p })[0].at(-1)
    expect(last({})).toEqual({ action: 'create-topic', label: 'Criar tópico' })
    const topic = { id: 't1', name: 'Raid', message_count: 1, last_activity_at: '', archived: false, locked: false }
    expect(last({ topic }, DIRECT_CHAT_PERMISSIONS)).toEqual({ action: 'open-topic', label: 'Abrir tópico' })
    expect(last({ system_kind: 'birthday' })?.action).toBe('reply')
  })
})
