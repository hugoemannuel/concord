import { describe, expect, it } from 'vitest'
import type { UserDetail, UserRow } from '../api/admin'
import {
  badgeLabel,
  channelTypeLabel,
  deviceText,
  levelLabel,
  emailStatus,
  moreServers,
  personName,
  situation,
  userMarkers
} from './accounts'

const row = (over: Partial<UserRow> = {}): UserRow => ({
  id: 'u1',
  username: 'bruno',
  display_name: 'Bruno',
  avatar_url: '',
  created_at: '2026-01-01T00:00:00Z',
  verified: true,
  suspended: false,
  is_bot: false,
  team: false,
  ...over
})

const detail = (over: Partial<UserDetail> = {}): UserDetail => ({
  ...row(),
  email: 'b@x.com',
  email_verified_at: '2026-03-02T10:00:00Z',
  suspended_at: null,
  removed: false,
  founder: false,
  online: false,
  servers: [],
  servers_total: 0,
  badges: [],
  last_device: null,
  ...over
})

describe('personName', () => {
  it('o nome, ou o @ quando não há', () => {
    expect(personName(row())).toBe('Bruno')
    expect(personName(row({ display_name: '' }))).toBe('@bruno')
  })
})

describe('userMarkers', () => {
  it('conta comum não tem marcador', () => {
    expect(userMarkers(row())).toEqual([])
  })
  it('bot, time, suspensa e e-mail por confirmar, nessa ordem', () => {
    expect(
      userMarkers(row({ is_bot: true, team: true, suspended: true, verified: false }))
    ).toEqual(['Bot', 'Time', 'Suspensa', 'E-mail por confirmar'])
  })
})

describe('emailStatus', () => {
  it('confirmado com a data, ou por confirmar', () => {
    expect(emailStatus(detail(), 'UTC')).toBe('confirmado em 02/03/2026')
    expect(emailStatus(detail({ email_verified_at: null }))).toBe('por confirmar')
  })
})

describe('situation', () => {
  it('ativa, suspensa desde, ou apagada', () => {
    expect(situation(detail())).toBe('Ativa')
    expect(situation(detail({ suspended_at: '2026-12-01T00:00:00Z' }), 'UTC')).toBe(
      'Suspensa desde 01/12/2026'
    )
    expect(situation(detail({ removed: true, suspended_at: '2026-12-01T00:00:00Z' }))).toBe(
      'Apagada'
    )
  })
})

describe('moreServers', () => {
  it('diz quantos ficaram de fora da lista', () => {
    expect(
      moreServers(detail({ servers: [{ id: 's', name: 'S', owner: false }], servers_total: 4 }))
    ).toBe('e mais 3')
    expect(moreServers(detail({ servers: null, servers_total: 0 }))).toBeNull()
  })
})

describe('deviceText', () => {
  const now = new Date('2026-12-14T12:00:00Z')
  it('versão, sistema, alvo e quando', () => {
    expect(
      deviceText(
        {
          app_version: '1.42.0',
          os: 'Windows',
          target: 'desktop',
          last_seen_at: '2026-12-14T11:55:00Z'
        },
        now
      )
    ).toBe('1.42.0 · Windows · desktop · há 5 min')
  })
  it('campo vazio sai; sem registro, diz que não há', () => {
    expect(
      deviceText(
        { app_version: '', os: 'Linux', target: 'web', last_seen_at: '2026-12-14T12:00:00Z' },
        now
      )
    ).toBe('Linux · web · agora')
    expect(deviceText(null, now)).toBe('Sem registro nos últimos 14 dias')
  })
})

describe('channelTypeLabel', () => {
  it('texto e voz; outro tipo cru', () => {
    expect(channelTypeLabel('text')).toBe('texto')
    expect(channelTypeLabel('voice')).toBe('voz')
    expect(channelTypeLabel('forum')).toBe('forum')
  })
})

describe('badgeLabel e levelLabel', () => {
  it('badge: o nome que o servidor manda já traz o tier; sem nome, a categoria e o nível', () => {
    expect(badgeLabel({ category: 'mensagens', tier: 3, name: 'Mensagens: Tagarela' })).toBe(
      'Mensagens: Tagarela'
    )
    expect(badgeLabel({ category: 'mensagens', tier: 1, name: '' })).toBe('mensagens · nível 1')
  })
  it('servidor sem nível não mostra nada', () => {
    expect(levelLabel(4)).toBe('Nível 4')
    expect(levelLabel(null)).toBeNull()
  })
})
