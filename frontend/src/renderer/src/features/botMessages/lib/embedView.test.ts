import { afterEach, describe, expect, it, vi } from 'vitest'
import { embedColor, embedViews, fieldRows, ownImageUrl } from './embedView'
import type { Embed } from './types'

const API = 'https://salinha.test/api'
const one = (e: Embed): ReturnType<typeof embedViews>[number] => embedViews([e], API)[0]

describe('embedColor', () => {
  it('aceita inteiro e #rrggbb', () => {
    expect(embedColor(0x5865f2)).toBe('#5865f2')
    expect(embedColor(255)).toBe('#0000ff')
    expect(embedColor(0)).toBe('#000000')
    expect(embedColor('#24934E')).toBe('#24934E')
  })
  it('o que não é cor não vai para o style', () => {
    for (const bad of [null, undefined, -1, 0x1000000, 1.5, NaN, 'red', 'url(https://x)', '#12']) {
      expect(embedColor(bad as never)).toBeNull()
    }
  })
})

describe('ownImageUrl', () => {
  afterEach(() => vi.unstubAllGlobals())
  it('só a imagem do próprio servidor, completa ou a partir de /api', () => {
    expect(ownImageUrl('/api/embed-images/a1', API)).toBe('https://salinha.test/api/embed-images/a1')
    expect(ownImageUrl('https://salinha.test/api/x', API)).toBe('https://salinha.test/api/x')
  })
  it('no app web a API é relativa à página', () => {
    vi.stubGlobal('location', { href: 'https://web.test/servers/1' })
    expect(ownImageUrl('/api/embed-images/a1', '/api')).toBe('https://web.test/api/embed-images/a1')
    expect(ownImageUrl('https://evil.test/a.png', '/api')).toBeNull()
  })
  it('outra origem, outro esquema e lixo: nada (não vaza o IP de quem lê)', () => {
    for (const bad of [
      'https://evil.test/a.png',
      '//evil.test/a.png',
      '/\\evil.test/a.png',
      'javascript:alert(1)',
      'data:image/png;base64,AA',
      'https://salinha.test@evil.test/a',
      '',
      undefined
    ]) {
      expect(ownImageUrl(bad, API), String(bad)).toBeNull()
    }
  })
})

describe('embedViews', () => {
  it('monta todas as partes', () => {
    const v = one({
      title: 'Título',
      url: 'https://exemplo.com',
      description: 'oi',
      color: 1,
      timestamp: '2026-12-23T10:00:00Z',
      author: { name: 'Ana', url: 'https://ana.dev', proxy_icon_url: '/api/i/1' },
      footer: { text: 'rodapé', proxy_icon_url: '/api/i/2' },
      image: { proxy_url: '/api/i/3', width: 800, height: 400 },
      thumbnail: { proxy_url: '/api/i/4' },
      fields: [{ name: 'a', value: 'b' }]
    })
    expect(v).toMatchObject({
      title: 'Título',
      href: 'https://exemplo.com',
      description: 'oi',
      color: '#000001',
      author: { name: 'Ana', href: 'https://ana.dev', iconUrl: 'https://salinha.test/api/i/1' },
      footer: { text: 'rodapé', iconUrl: 'https://salinha.test/api/i/2' },
      image: { src: 'https://salinha.test/api/i/3', width: 800, height: 400 },
      thumbnail: { src: 'https://salinha.test/api/i/4' }
    })
    expect(v.timestamp).toBe('2026-12-23T10:00:00Z')
  })

  it('link perigoso vira só texto', () => {
    const v = one({ title: 'x', url: 'javascript:alert(1)', author: { name: 'a', url: 'https://b.com@evil.com' } })
    expect(v.href).toBeNull()
    expect(v.author?.href).toBeNull()
  })

  it('imagem sem cópia no servidor não aparece, o resto sim', () => {
    const v = one({ title: 'x', image: { url: 'https://evil.test/a.png' } as never })
    expect(v.image).toBeNull()
    expect(v.title).toBe('x')
  })

  it('data inválida some; embed vazio ou fora do formato não vira cartão', () => {
    expect(one({ title: 'x', timestamp: 'ontem' }).timestamp).toBeNull()
    expect(embedViews([{}, null, 'oi', { color: 3 }] as never, API)).toEqual([])
    expect(embedViews(null, API)).toEqual([])
    expect(embedViews('oi' as never, API)).toEqual([])
  })

  it('no máximo 10', () => {
    expect(embedViews(Array.from({ length: 12 }, () => ({ title: 'x' })), API)).toHaveLength(10)
  })
})

describe('fieldRows', () => {
  const f = (name: string, inline = false): { name: string; value: string; inline: boolean } => ({
    name,
    value: 'v',
    inline
  })
  it('até três em linha por fileira; o que não é em linha ocupa a dele', () => {
    const rows = fieldRows([f('a', true), f('b', true), f('c', true), f('d', true), f('e'), f('g', true)])
    expect(rows.map((r) => r.map((x) => x.name))).toEqual([['a', 'b', 'c'], ['d'], ['e'], ['g']])
  })
  it('campo sem nome e sem valor sai; no máximo 25', () => {
    expect(fieldRows([{ name: '', value: '' }])).toEqual([])
    expect(fieldRows(Array.from({ length: 30 }, () => f('a')))).toHaveLength(25)
    expect(fieldRows(undefined)).toEqual([])
  })
})
