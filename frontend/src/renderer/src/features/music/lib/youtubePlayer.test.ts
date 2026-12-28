import { describe, expect, it } from 'vitest'
import { commandMessage, musicEmbedSrc, PLAYER, readPlayerMessage, YOUTUBE_ORIGIN } from './youtubePlayer'

const message = (body: unknown): string => JSON.stringify(body)

describe('player do YouTube', () => {
  it('abre parado, no ponto da música, e recusa id que não é do YouTube', () => {
    const src = new URL(musicEmbedSrc('kXYiU_JCYtU', 61.8) ?? '')
    expect(src.origin).toBe(YOUTUBE_ORIGIN)
    expect(src.pathname).toBe('/embed/kXYiU_JCYtU')
    expect(src.searchParams.get('start')).toBe('61')
    expect(src.searchParams.get('enablejsapi')).toBe('1')
    expect(src.searchParams.has('autoplay')).toBe(false)
    expect(musicEmbedSrc('kXYiU_JCYtU', -3)).not.toContain('start=')
    expect(musicEmbedSrc('../../evil?x', 0)).toBeNull()
  })

  it('lê estado e tempo, e avisa quando o navegador não deixou tocar', () => {
    const read = (body: unknown): unknown => readPlayerMessage(YOUTUBE_ORIGIN, message(body))
    expect(read({ event: 'infoDelivery', info: { playerState: 1, currentTime: 12.5 } })).toEqual({
      state: PLAYER.playing,
      time: 12.5
    })
    expect(read({ event: 'infoDelivery', info: { currentTime: 13 } })).toEqual({ time: 13 })
    expect(read({ event: 'onAutoplayBlocked' })).toEqual({ blocked: true })
  })

  it('ignora mensagem de outra página, quebrada ou sem novidade', () => {
    expect(readPlayerMessage('https://evil.example', message({ info: { playerState: 1 } }))).toBeNull()
    expect(readPlayerMessage(YOUTUBE_ORIGIN, '{')).toBeNull()
    expect(readPlayerMessage(YOUTUBE_ORIGIN, { info: {} })).toBeNull()
    expect(readPlayerMessage(YOUTUBE_ORIGIN, 'null')).toBeNull()
    expect(readPlayerMessage(YOUTUBE_ORIGIN, message({ event: 'infoDelivery', info: { volume: 3 } }))).toBeNull()
  })

  it('manda o comando no formato do player', () => {
    expect(JSON.parse(commandMessage('seekTo', 30, true))).toMatchObject({
      event: 'command',
      func: 'seekTo',
      args: [30, true]
    })
  })
})
