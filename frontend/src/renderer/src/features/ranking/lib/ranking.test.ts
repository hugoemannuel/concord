import { describe, expect, it } from 'vitest'
import type { MyRank, RankingEntry } from '../api/ranking'
import {
  cardContact,
  formatXp,
  isOutsideList,
  myPositionText,
  podiumFallbackBanner,
  podiumGridClass,
  podiumProfileOf,
  podiumSlots,
  podiumStatusOf,
  positionLabel,
  rankArtOf,
  splitRanking
} from './ranking'

const entry = (position: number): RankingEntry => ({
  position,
  user_id: `u${position}`,
  username: `user${position}`,
  relationship: 'friend',
  display_name: `User ${position}`,
  avatar_url: null,
  name_style: { font: 'default', effect: 'solid', colors: [] },
  level: 10,
  xp: 1000 - position
})
const list = (n: number): RankingEntry[] => Array.from({ length: n }, (_, i) => entry(i + 1))

describe('splitRanking', () => {
  it('separa os 3 primeiros do resto', () => {
    const { podium, rest } = splitRanking(list(5))
    expect(podium.map((e) => e.position)).toEqual([1, 2, 3])
    expect(rest.map((e) => e.position)).toEqual([4, 5])
  })

  it('com menos de 3 pessoas, só há pódio', () => {
    const { podium, rest } = splitRanking(list(2))
    expect(podium).toHaveLength(2)
    expect(rest).toEqual([])
  })
})

describe('podiumSlots', () => {
  it('põe o 1º no meio, entre o 2º e o 3º', () => {
    expect(podiumSlots(list(3)).map((s) => s.entry.position)).toEqual([2, 1, 3])
  })

  it('sem o 3º, mantém 2º e 1º no lugar certo', () => {
    expect(podiumSlots(list(2)).map((s) => s.entry.position)).toEqual([2, 1])
  })

  it('um só: ele no meio', () => {
    expect(podiumSlots(list(1)).map((s) => s.entry.position)).toEqual([1])
  })
})

describe('textos', () => {
  it('positionLabel', () => expect(positionLabel(12)).toBe('#12'))

  it('formatXp usa separador de milhar em português', () => {
    expect(formatXp(12345)).toBe('12.345 XP')
  })

  const me: MyRank = { position: 250, level: 12, xp: 3000 }
  it('myPositionText', () => {
    expect(myPositionText(me)).toBe('Sua posição: #250')
    expect(myPositionText(null)).toBe('Fique em call para entrar no ranking')
  })

  it('isOutsideList: fora da lista mostrada', () => {
    expect(isOutsideList(me, list(100))).toBe(true)
    expect(isOutsideList({ ...me, position: 7 }, list(100))).toBe(false)
    expect(isOutsideList(null, list(100))).toBe(false)
  })
})

describe('cardContact', () => {
  it('sem vínculo, o cartão abre sem o @ e marcado como none', () => {
    const stranger = { ...entry(1), username: '', relationship: 'none' as const }
    expect(cardContact(stranger)).toEqual({ username: undefined, relationship: 'none' })
  })

  it('mesmo se o @ vier, sem vínculo ele não vai para o cartão', () => {
    const stranger = { ...entry(1), relationship: 'none' as const }
    expect(cardContact(stranger).username).toBeUndefined()
  })

  it('com vínculo, leva o @ para o cartão', () => {
    expect(cardContact({ ...entry(1), relationship: 'shared_server' })).toEqual({
      username: 'user1',
      relationship: 'shared_server'
    })
  })
})

describe('rankArtOf', () => {
  it('prefere banner_url do usuário à faixa antiga', () => {
    expect(
      rankArtOf({
        ...entry(4),
        banner_url: '/api/profile-media/banner-4',
        nameplate_url: '/api/profile-media/faixa-4'
      })
    ).toEqual({ kind: 'image', url: '/api/profile-media/banner-4' })
  })

  it('usa nameplate_url quando não há banner_url', () => {
    expect(
      rankArtOf({ ...entry(4), nameplate_url: '/api/profile-media/faixa-4' })
    ).toEqual({ kind: 'image', url: '/api/profile-media/faixa-4' })
  })

  it('usa banner_color quando não há imagem', () => {
    expect(rankArtOf({ ...entry(4), banner_color: '#783525' })).toEqual({
      kind: 'color',
      color: '#783525'
    })
  })

  it('devolve null sem arte ou para Pessoa oculta', () => {
    expect(rankArtOf(entry(4))).toBeNull()
    expect(
      rankArtOf({
        ...entry(4),
        banner_url: '/api/profile-media/banner-4',
        banner_color: '#783525',
        hidden: true
      })
    ).toBeNull()
  })
})

describe('podium helpers', () => {
  it('podiumFallbackBanner gera degradê da faixa do nível', () => {
    expect(podiumFallbackBanner(43)).toContain('linear-gradient(135deg,')
  })

  it('podiumGridClass adapta colunas à quantidade no pódio', () => {
    expect(podiumGridClass(1)).toContain('max-w-sm')
    expect(podiumGridClass(2)).toContain('md:grid-cols-2')
    expect(podiumGridClass(3)).toContain('md:grid-cols-3')
  })

  it('podiumProfileOf sobrepõe dados vivos e zera tudo na Pessoa oculta', () => {
    const base: RankingEntry = {
      ...entry(1),
      banner_url: '/api/profile-media/antigo',
      bio: ' Bio antiga ',
      status_text: ' Nota antiga '
    }
    const merged = podiumProfileOf(base, {
      display_name: 'Novo Nome',
      banner_url: null,
      banner_color: '#112233',
      bio: ' Nova bio ',
      status_text: ' Nova nota '
    })
    expect(merged.displayName).toBe('Novo Nome')
    expect(merged.bannerUrl).toBeNull()
    expect(merged.bannerColor).toBe('#112233')
    expect(merged.bio).toBe('Nova bio')
    expect(merged.note).toBe('Nova nota')

    const hiddenData = podiumProfileOf({ ...base, hidden: true }, { bio: 'vazar' })
    expect(hiddenData.bio).toBe('')
    expect(hiddenData.username).toBeUndefined()
  })

  it('podiumStatusOf respeita oculta, próprio status e presença conhecida', () => {
    expect(podiumStatusOf({ hidden: true, isMe: true })).toBeNull()
    expect(podiumStatusOf({ isMe: true, meStatus: 'dnd' })).toBe('dnd')
    expect(podiumStatusOf({ isMe: true })).toBe('online')
    expect(podiumStatusOf({ isMe: false, knownStatus: 'idle' })).toBe('idle')
    expect(podiumStatusOf({ isMe: false })).toBeNull()
  })
})
