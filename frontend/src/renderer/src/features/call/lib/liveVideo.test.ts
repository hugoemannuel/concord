import { describe, expect, it, vi } from 'vitest'
import {
  attachVideoStream,
  closesStatsPanel,
  liveOwner,
  shouldRenderVideo,
  syncVideoPlayback
} from './liveVideo'

const stream = (): MediaStream => ({}) as MediaStream

describe('liveOwner', () => {
  const mine = stream()
  const bia = stream()
  const camera = stream()

  it('minha tela, a de quem assisto ou nenhuma (câmera)', () => {
    expect(liveOwner(mine, mine, { bia }, 'eu')).toEqual({ userId: 'eu', local: true })
    expect(liveOwner(bia, mine, { bia }, 'eu')).toEqual({ userId: 'bia', local: false })
    expect(liveOwner(camera, mine, { bia }, 'eu')).toBeNull()
    expect(liveOwner(camera, null, {}, 'eu')).toBeNull()
  })

  it('Esc fecha o painel; outras teclas não', () => {
    expect(closesStatsPanel('Escape')).toBe(true)
    expect(closesStatsPanel('Enter')).toBe(false)
  })
})

describe('preview local em segundo plano', () => {
  it('pausa só a própria tela quando a janela está em segundo plano', () => {
    expect(shouldRenderVideo(true, true)).toBe(false)
    expect(shouldRenderVideo(true, false)).toBe(true)
    expect(shouldRenderVideo(false, true)).toBe(true)
    expect(shouldRenderVideo(false, false)).toBe(true)
  })

  it('attachVideoStream anexa no mount e desanexa no cleanup; syncVideoPlayback pausa sem apagar para preto', async () => {
    const s = stream()
    const el = {
      srcObject: null as MediaProvider | null,
      pause: vi.fn(),
      play: vi.fn(async () => {
        throw new Error('autoplay')
      })
    }

    const detach = attachVideoStream(el, s)
    expect(el.srcObject).toBe(s)

    syncVideoPlayback(el, false)
    expect(el.pause).toHaveBeenCalledTimes(1)
    expect(el.srcObject).toBe(s)

    syncVideoPlayback(el, true)
    expect(el.play).toHaveBeenCalledTimes(1)

    detach()
    expect(el.pause).toHaveBeenCalledTimes(2)
    expect(el.srcObject).toBeNull()
  })
})
