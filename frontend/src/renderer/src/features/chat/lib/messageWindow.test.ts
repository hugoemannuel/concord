import { describe, expect, it } from 'vitest'
import type { Message } from '../api/messages'
import {
  analyzeAroundWindow,
  applyNewerPage,
  aroundSideLimits,
  presentPageResult
} from './messageWindow'

const msg = (n: number): Message =>
  ({
    id: `m${n}`,
    content: `msg ${n}`,
    author_id: 'ana',
    created_at: new Date(Date.UTC(2026, 0, 1, 0, 0, n)).toISOString()
  }) as Message

const range = (from: number, to: number): Message[] =>
  Array.from({ length: to - from + 1 }, (_, i) => msg(from + i))

const desc = (list: Message[]): Message[] => [...list].reverse()

describe('aroundSideLimits', () => {
  it('bate com a divisão do backend (50 -> 25 antes, 24 depois)', () => {
    expect(aroundSideLimits(50)).toEqual({ before: 25, after: 24 })
    expect(aroundSideLimits(10)).toEqual({ before: 5, after: 4 })
    expect(aroundSideLimits(1)).toEqual({ before: 0, after: 0 })
  })
})

describe('analyzeAroundWindow', () => {
  it('alvo ausente na resposta: found = false', () => {
    const res = analyzeAroundWindow({
      page: desc(range(1, 5)),
      targetId: 'nao-existe',
      current: range(100, 150),
      currentlyDetached: false,
      limit: 50
    })
    expect(res).toEqual({ found: false })
  })

  it('mensagem muito antiga longe do presente: substitui pela janela e marca detached = true', () => {
    // 25 antes (1..25) + alvo (26) + 24 depois (27..50)
    const res = analyzeAroundWindow({
      page: desc(range(1, 50)),
      targetId: 'm26',
      current: range(501, 550),
      currentlyDetached: false,
      limit: 50
    })
    expect(res.found).toBe(true)
    if (!res.found) return
    expect(res.replaced).toBe(true)
    expect(res.detached).toBe(true)
    expect(res.hasOlder).toBe(true)
    expect(res.messages.map((m) => m.id)).toEqual(range(1, 50).map((m) => m.id))
  })

  it('mensagem no início do canal: hasOlder = false e detached = true se ainda há 24 depois', () => {
    // 5 antes (1..5) + alvo (6) + 24 depois (7..30)
    const res = analyzeAroundWindow({
      page: desc(range(1, 30)),
      targetId: 'm6',
      current: range(501, 550),
      currentlyDetached: false,
      limit: 50
    })
    expect(res.found).toBe(true)
    if (!res.found) return
    expect(res.hasOlder).toBe(false)
    expect(res.detached).toBe(true)
    expect(res.replaced).toBe(true)
  })

  it('mensagem perto do presente (encosta na lista atual): mescla e mantém conectado (detached = false)', () => {
    // Janela 61..110 encosta no presente 101..150
    const res = analyzeAroundWindow({
      page: desc(range(61, 110)),
      targetId: 'm86',
      current: range(101, 150),
      currentlyDetached: false,
      limit: 50
    })
    expect(res.found).toBe(true)
    if (!res.found) return
    expect(res.detached).toBe(false)
    expect(res.replaced).toBe(false)
    expect(res.messages[0].id).toBe('m61')
    expect(res.messages.at(-1)?.id).toBe('m150')
  })

  it('menos que afterLimit mensagens após o alvo: já chegou ao presente (detached = false)', () => {
    // 10 antes (1..10) + alvo (11) + 5 depois (12..16)
    const res = analyzeAroundWindow({
      page: desc(range(1, 16)),
      targetId: 'm11',
      current: range(10, 16),
      currentlyDetached: true,
      limit: 50
    })
    expect(res.found).toBe(true)
    if (!res.found) return
    expect(res.detached).toBe(false)
    expect(res.hasOlder).toBe(false)
  })
})

describe('applyNewerPage', () => {
  it('página cheia mantém detached = true e ordena ascendente', () => {
    const res = applyNewerPage(range(1, 50), desc(range(51, 100)), 50)
    expect(res.detached).toBe(true)
    expect(res.messages[0].id).toBe('m1')
    expect(res.messages.at(-1)?.id).toBe('m100')
  })

  it('página incompleta ou vazia encerra o modo histórico (detached = false)', () => {
    const partial = applyNewerPage(range(1, 50), desc(range(51, 60)), 50)
    expect(partial.detached).toBe(false)
    expect(partial.messages.at(-1)?.id).toBe('m60')

    const empty = applyNewerPage(range(1, 50), [], 50)
    expect(empty.detached).toBe(false)
  })
})

describe('presentPageResult', () => {
  it('ordena a página mais recente e indica se há histórico anterior', () => {
    const full = presentPageResult(desc(range(51, 100)), 50)
    expect(full.hasOlder).toBe(true)
    expect(full.messages[0].id).toBe('m51')
    expect(full.messages.at(-1)?.id).toBe('m100')

    const short = presentPageResult(desc(range(1, 10)), 50)
    expect(short.hasOlder).toBe(false)
  })
})
