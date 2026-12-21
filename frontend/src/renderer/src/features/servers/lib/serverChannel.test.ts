import { describe, expect, it } from 'vitest'
import { landingPath, lastServerChannel, rememberVisited, resolveServerChannel } from './serverChannel'

const ch = (
  id: string,
  server_id: string,
  type = 'text',
  created_at = '2026-01-01T00:00:00Z'
): { id: string; server_id: string; type: string; created_at: string } => ({
  id,
  server_id,
  type,
  created_at
})

describe('resolveServerChannel', () => {
  const a = [ch('a1', 'A')]
  const b = [
    ch('b-voz', 'B', 'voice'),
    ch('b1', 'B'),
    ch('b2', 'B', 'text', '2026-02-01T00:00:00Z')
  ]

  it('ignora canais de outro servidor (lista ainda do servidor anterior)', () => {
    expect(resolveServerChannel('B', { id: 'B' }, a)).toBeNull()
  })

  it('usa o último visitado quando ele ainda existe', () => {
    expect(resolveServerChannel('B', { id: 'B' }, b, 'b2')).toBe('b2')
  })

  it('descarta último visitado inexistente, de voz ou de outro servidor', () => {
    expect(resolveServerChannel('B', { id: 'B' }, b, 'gone')).toBe('b1')
    expect(resolveServerChannel('B', { id: 'B' }, b, 'b-voz')).toBe('b1')
    expect(resolveServerChannel('B', { id: 'B' }, [...a, ...b], 'a1')).toBe('b1')
  })

  it('sem histórico usa o canal principal, senão o primeiro de texto', () => {
    expect(resolveServerChannel('B', { id: 'B', primary_channel_id: 'b2' }, b)).toBe('b2')
    expect(resolveServerChannel('B', { id: 'B' }, b)).toBe('b1')
  })

  it('ignora o canal principal de um servidor que ainda é o anterior', () => {
    expect(resolveServerChannel('B', { id: 'A', primary_channel_id: 'a1' }, b)).toBe('b1')
  })

  it('servidor só com voz não tem canal de texto', () => {
    expect(resolveServerChannel('B', { id: 'B' }, [ch('v', 'B', 'voice')])).toBeNull()
  })
})

describe('rememberVisited', () => {
  it('guarda texto e fórum; voz e canal de outro servidor, não', () => {
    const channels = [ch('t', 'R', 'text'), ch('f', 'R', 'forum'), ch('v', 'R', 'voice'), ch('x', 'S', 'text')]
    rememberVisited('R', 'x', channels)
    expect(lastServerChannel('R')).toBeNull()
    rememberVisited('R', 't', channels)
    rememberVisited('R', 'v', channels)
    expect(lastServerChannel('R')).toBe('t')
    rememberVisited('R', 'f', channels)
    expect(lastServerChannel('R')).toBe('f')
  })
})

describe('landingPath', () => {
  it('o último visitado; sem histórico, o de texto; sem nenhum, fica nas boas-vindas', () => {
    const channels = [ch('l1', 'L', 'text'), ch('l2', 'L', 'text')]
    expect(landingPath({ id: 'L' }, channels)).toBe('/servers/L/channels/l1')
    rememberVisited('L', 'l2', channels)
    expect(landingPath({ id: 'L' }, channels)).toBe('/servers/L/channels/l2')
    expect(landingPath({ id: 'M' }, [ch('v', 'M', 'voice')])).toBeNull()
  })
})
