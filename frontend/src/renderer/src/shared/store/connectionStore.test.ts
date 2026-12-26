import { beforeEach, describe, expect, it } from 'vitest'
import { noteWsAlive, WS_ALIVE_FOR_MS } from '../lib/wsAlive'
import { HEARTBEAT_EVERY_MS } from '../lib/wsHeartbeat'
import { INITIAL_WS_STATUS } from '../lib/wsStatus'
import { useConnectionStore, wsOpenSince } from './connectionStore'

const OPENED = 1_000_000
const wsOpen = (openedAt: number | null): void =>
  useConnectionStore.setState({ ws: { ...INITIAL_WS_STATUS, openedAt } })

beforeEach(() => {
  noteWsAlive(0)
  wsOpen(OPENED)
})

describe('wsOpenSince', () => {
  it('fora do ar: null', () => {
    wsOpen(null)
    expect(wsOpenSince(OPENED)).toBeNull()
  })

  it('acabou de abrir, sem mensagem ainda: vale desde a abertura', () => {
    expect(wsOpenSince(OPENED + HEARTBEAT_EVERY_MS)).toBe(OPENED)
  })

  it('janela só quieta: o pong de cada batimento basta', () => {
    const later = OPENED + 60 * 60_000
    noteWsAlive(later)
    expect(wsOpenSince(later + HEARTBEAT_EVERY_MS)).toBe(OPENED)
    // Aba oculta no navegador: o batimento sai de minuto em minuto.
    expect(wsOpenSince(later + 60_000)).toBe(OPENED)
  })

  it('o computador dormiu e nada chegou desde então: a conexão pode estar morta', () => {
    noteWsAlive(OPENED + 1000)
    expect(wsOpenSince(OPENED + 1000 + WS_ALIVE_FOR_MS)).toBeNull()
    // Estava viva: o primeiro pong resolve.
    noteWsAlive(OPENED + 1000 + WS_ALIVE_FOR_MS)
    expect(wsOpenSince(OPENED + 2000 + WS_ALIVE_FOR_MS)).toBe(OPENED)
  })
})
