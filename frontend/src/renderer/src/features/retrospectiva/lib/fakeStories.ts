import type { RetroStory } from '../api/retrospectiva'

/**
 * Pessoas de mentira para os testes e para a prévia em desenvolvimento
 * (retrospectiva-previa.html). O app nunca importa este arquivo.
 */
const dates = (from: string, picks: number[]): string[] =>
  picks.map((n) => new Date(Date.parse(from) + n * 86_400_000).toISOString().slice(0, 10))

const every = (n: number, skip: (i: number) => boolean): number[] =>
  Array.from({ length: n }, (_, i) => i).filter((i) => !skip(i))

export const MUITO: RetroStory = {
  person: { name: 'Marina Duarte', avatar_url: null },
  days: {
    since: '2026-10-24',
    until: '2026-12-28',
    total: 66,
    active: dates('2026-10-24', every(66, (i) => i % 5 === 3 || i % 11 === 7)),
    newcomer: true
  },
  messages: {
    total: 1284,
    busiest_day: { date: '2026-11-22', count: 143 },
    place: { channel: 'papo-furado', server: 'Casa da Bia', count: 611 }
  },
  hours: {
    favorite: 22,
    counts: [9, 5, 2, 1, 0, 0, 1, 2, 4, 6, 8, 7, 9, 8, 10, 12, 14, 15, 19, 26, 34, 41, 47, 30]
  },
  voice: {
    seconds: 212 * 3600,
    longest_seconds: 7 * 3600 + 42 * 60,
    people: 63,
    companion: { name: 'Caio', avatar_url: null, seconds: 96 * 3600 }
  },
  lives: { seconds: 38 * 3600, recent: 6 },
  // design-allow: o emoji é o dado (a reação da pessoa)
  reactions: { given: 413, received: 286, favorite: { emoji: '🔥', count: 121 } },
  badges: { count: 14, rarest: { category: 'coruja', tier: 3, name: 'Coruja', rarity: 'epico' } },
  level: 34,
  friends: 11,
  gifts: 87,
  ranks: [
    { metric: 'voice', percent: 3 },
    { metric: 'messages', percent: 6 }
  ],
  title: { key: 'caracol', name: 'Residência fixa na call', reason: 'Tem gente que entra na call. Você mora nela.' }
}

export const POUCO: RetroStory = {
  person: { name: 'Beto', avatar_url: null },
  days: {
    since: '2026-11-30',
    until: '2026-12-28',
    total: 29,
    active: dates('2026-11-30', [0, 1, 6, 13, 20]),
    newcomer: true
  },
  messages: { total: 17, busiest_day: { date: '2026-12-06', count: 9 }, place: null },
  hours: null,
  voice: { seconds: 47 * 60, longest_seconds: 31 * 60, people: 3, companion: null },
  lives: null,
  // design-allow: o emoji é o dado (a reação da pessoa)
  reactions: { given: 4, received: 1, favorite: { emoji: '😂', count: 3 } },
  badges: { count: 1, rarest: { category: 'primeira', tier: 1, name: 'Quebra-gelo', rarity: 'raro' } },
  level: 3,
  friends: 1,
  gifts: 0,
  ranks: [],
  title: { key: 'casa', name: 'Gente da casa', reason: 'Você já sabe onde fica o interruptor.' }
}

export const ONTEM: RetroStory = {
  person: { name: 'Lia', avatar_url: null },
  days: { since: '2026-12-27', until: '2026-12-28', total: 2, active: [], newcomer: true },
  messages: null,
  hours: null,
  voice: null,
  lives: null,
  reactions: null,
  badges: null,
  level: 1,
  friends: 0,
  gifts: 0,
  ranks: [],
  title: { key: 'novato', name: 'Chegou chegando', reason: 'Mal entrou e a casa já tem a sua cara.' }
}
