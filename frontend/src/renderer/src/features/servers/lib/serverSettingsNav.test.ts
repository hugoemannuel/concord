import { describe, expect, it } from 'vitest'
import { ALL_PERMISSIONS, DEFAULT_EVERYONE, Perm } from './permissions'
import {
  canOpenServerSettings,
  resolveServerSection,
  serverSectionLabel,
  visibleServerSections
} from './serverSettingsNav'

const ids = (perms: number): string[] => visibleServerSections(perms).map((s) => s.id)
const ownerIds = (perms: number): string[] => visibleServerSections(perms, true).map((s) => s.id)

describe('seções das configurações do servidor', () => {
  it('membro comum só vê emojis, figurinhas e sons (liga os plugins pela barra do canal)', () => {
    expect(ids(DEFAULT_EVERYONE)).toEqual(['emojis', 'stickers', 'sounds'])
    expect(canOpenServerSettings(DEFAULT_EVERYONE)).toBe(true)
    expect(canOpenServerSettings(0)).toBe(false)
  })

  it('cada expressão abre com a permissão de adicionar ou com Gerenciar expressões', () => {
    expect(ids(Perm.ADD_EMOJIS)).toEqual(['emojis'])
    expect(ids(Perm.ADD_STICKERS)).toEqual(['stickers'])
    expect(ids(Perm.ADD_SOUNDS)).toEqual(['sounds'])
    expect(ids(Perm.MANAGE_EXPRESSIONS)).toEqual(['emojis', 'stickers', 'sounds'])
    expect(serverSectionLabel(visibleServerSections(Perm.MANAGE_EXPRESSIONS), 'stickers')).toBe('Figurinhas')
  })

  it('com Gerenciar servidor, Plugins e Rank global vêm antes de Nível', () => {
    expect(ids(Perm.MANAGE_SERVER).slice(-4)).toEqual(['plugins', 'ranking', 'salinhas-em-jogo', 'level'])
    expect(serverSectionLabel(visibleServerSections(Perm.MANAGE_SERVER), 'ranking')).toBe('Rank global')
  })

  it('Pedidos de entrada: só com Administrador, logo depois de Boas-vindas', () => {
    expect(ids(Perm.BAN_MEMBERS)).not.toContain('join-requests')
    expect(ids(Perm.MANAGE_SERVER)).not.toContain('join-requests')
    expect(serverSectionLabel(visibleServerSections(Perm.ADMINISTRATOR), 'join-requests')).toBe('Pedidos de entrada')
  })

  it('Denúncias: só com Administrador, logo depois de Pedidos de entrada', () => {
    expect(ids(Perm.MANAGE_SERVER)).not.toContain('reports')
    expect(ids(Perm.MANAGE_MESSAGES)).not.toContain('reports')
    expect(serverSectionLabel(visibleServerSections(Perm.ADMINISTRATOR), 'reports')).toBe('Denúncias')
  })

  it('Estatísticas: só com Gerenciar servidor', () => {
    expect(ids(Perm.VIEW_AUDIT_LOG | Perm.MANAGE_ROLES)).not.toContain('stats')
    expect(serverSectionLabel(visibleServerSections(Perm.MANAGE_SERVER), 'stats')).toBe('Estatísticas')
  })

  it('o dono e o administrador veem todas', () => {
    expect(ids(ALL_PERMISSIONS)).toEqual(['overview', 'tag', 'look', 'emojis', 'stickers', 'sounds', 'roles', 'members', 'bans', 'invites', 'welcome', 'join-requests', 'reports', 'audit', 'stats', 'bots', 'webhooks', 'plugins', 'ranking', 'salinhas-em-jogo', 'level'])
  })

  it('cada permissão abre só o que usa', () => {
    expect(ids(Perm.MANAGE_SERVER)).toEqual(['overview', 'tag', 'look', 'invites', 'welcome', 'stats', 'bots', 'webhooks', 'plugins', 'ranking', 'salinhas-em-jogo', 'level'])
    expect(ids(Perm.MANAGE_ROLES)).toEqual(['roles', 'members', 'level'])
    expect(ids(Perm.KICK_MEMBERS)).toEqual(['members', 'level'])
    expect(ids(Perm.BAN_MEMBERS)).toEqual(['members', 'bans', 'level'])
    expect(ids(Perm.MANAGE_NICKNAMES)).toEqual(['members', 'level'])
    // O registro de auditoria só para quem tem a permissão (ou o dono/administrador).
    expect(ids(Perm.VIEW_AUDIT_LOG)).toEqual(['audit'])
  })

  it('só "Alterar apelido" (o próprio): nenhuma seção', () => {
    expect(ids(Perm.CHANGE_NICKNAME)).toEqual([])
  })

  it('o moderador padrão (editar servidor + expulsar) vê o perfil e membros', () => {
    const mod = DEFAULT_EVERYONE | Perm.MANAGE_SERVER | Perm.MANAGE_CHANNELS | Perm.KICK_MEMBERS
    expect(ids(mod)).toEqual(['overview', 'tag', 'look', 'emojis', 'stickers', 'sounds', 'members', 'invites', 'welcome', 'stats', 'bots', 'webhooks', 'plugins', 'ranking', 'salinhas-em-jogo', 'level'])
    expect(canOpenServerSettings(mod)).toBe(true)
  })

  it('resolveServerSection cai na primeira seção visível', () => {
    expect(resolveServerSection(Perm.KICK_MEMBERS, 'bans')).toBe('members')
    expect(resolveServerSection(Perm.BAN_MEMBERS, 'bans')).toBe('bans')
    expect(resolveServerSection(ALL_PERMISSIONS, 'roles')).toBe('roles')
    expect(resolveServerSection(0, 'overview')).toBeNull()
  })
})

describe('serverSectionLabel', () => {
  it('o nome da seção aberta, ou vazio se não houver', () => {
    const sections = visibleServerSections(Perm.MANAGE_ROLES | Perm.BAN_MEMBERS)
    expect(serverSectionLabel(sections, 'bans')).toBe('Banimentos')
    expect(serverSectionLabel(sections, 'overview')).toBe('')
    expect(serverSectionLabel(sections, null)).toBe('')
  })

  it('Eventos aparece para quem recebeu a configuração dos eventos, mesmo sem nenhuma permissão', () => {
    expect(visibleServerSections(0, false, true).map((s) => s.id)).toEqual(['events'])
    expect(canOpenServerSettings(0, false, true)).toBe(true)
    expect(canOpenServerSettings(0, false, false)).toBe(false)
    expect(resolveServerSection(0, 'overview', false, true)).toBe('events')
  })

  it('Eventos é do dono e de quem recebeu a configuração: o administrador não vê, e entra antes de Nível', () => {
    expect(ids(ALL_PERMISSIONS)).not.toContain('events')
    expect(ownerIds(ALL_PERMISSIONS)).toEqual(['overview', 'tag', 'look', 'emojis', 'stickers', 'sounds', 'roles', 'members', 'bans', 'invites', 'welcome', 'join-requests', 'reports', 'audit', 'stats', 'events', 'bots', 'webhooks', 'plugins', 'ranking', 'salinhas-em-jogo', 'level'])
  })

  it('pedir Eventos sem ser o dono cai na primeira seção visível', () => {
    expect(resolveServerSection(ALL_PERMISSIONS, 'events')).toBe('overview')
    expect(resolveServerSection(ALL_PERMISSIONS, 'events', true)).toBe('events')
  })

  it('o título da seção vem do rótulo', () => {
    expect(serverSectionLabel(visibleServerSections(ALL_PERMISSIONS, true), 'events')).toBe('Eventos')
  })
})
