import type { Message } from '../api/messages'
import { DIRECT_CHAT_PERMISSIONS } from './chatPermissions'
import { canEditMessage, messageMenuGroups, QUICK_REACTIONS } from './messageMenu'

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
    expect(actions(groups)).toEqual([['react', 'edit', 'reply'], ['favorite', 'copy'], ['delete']])
    expect(groups[2][0]).toEqual({ action: 'delete', label: 'Excluir mensagem', danger: true })
  })

  it('mensagem de outra pessoa sem moderação: sem editar nem excluir', () => {
    expect(actions(messageMenuGroups(msg({ author_id: 'outro' }), base))).toEqual([['react', 'reply'], ['favorite', 'copy']])
  })

  it('moderador no canal: fixar e excluir (moderação)', () => {
    const permissions = { canReact: true, canModerate: true, canPin: true, canDeleteOwn: true, canMentionEveryone: false, canUseExternalEmojis: true }
    const groups = messageMenuGroups(msg({ author_id: 'outro' }), { ...base, permissions })
    expect(actions(groups)).toEqual([['react', 'reply'], ['pin', 'favorite', 'copy'], ['delete']])
    expect(groups[2][0].label).toBe('Excluir mensagem (moderação)')
  })

  it('fixada vira Desafixar; favorita vira Remover das favoritas', () => {
    const permissions = { canReact: true, canModerate: false, canPin: true, canDeleteOwn: true, canMentionEveryone: false, canUseExternalEmojis: true }
    const groups = messageMenuGroups(msg({ pinned_at: '2026-12-01T10:00:00Z' }), { ...base, permissions, isFavorite: true })
    expect(groups[1].map((i) => i.label)).toEqual(['Desafixar mensagem', 'Remover das favoritas', 'Copiar texto'])
  })

  it('sem texto não copia; sem permissão de reagir não reage; canal de sistema não exclui', () => {
    const permissions = { canReact: false, canModerate: false, canPin: false, canDeleteOwn: false, canMentionEveryone: false, canUseExternalEmojis: true }
    expect(actions(messageMenuGroups(msg({ content: '', gif_url: 'g' }), { ...base, permissions }))).toEqual([['edit', 'reply'], ['favorite']])
  })

  it('as reações rápidas são as do desktop', () => {
    expect(QUICK_REACTIONS).toEqual(['👍', '❤️', '😂', '🔥'])
  })
})
