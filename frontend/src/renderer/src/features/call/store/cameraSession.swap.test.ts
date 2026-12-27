import { beforeEach, describe, expect, it, vi } from 'vitest'

// A troca do vídeo da câmera ligada: outro aparelho.

vi.mock('../lib/rtc', () => ({ getCameraStream: vi.fn() }))
vi.mock('../lib/backgroundPipeline', () => ({ createBackgroundPipeline: vi.fn() }))
vi.mock('../../../shared/store/toastStore', () => ({ showToast: { error: vi.fn() } }))

import { showToast } from '../../../shared/store/toastStore'
import {
  allStopped,
  blur,
  fakeStream,
  flush,
  openCamera,
  pipelines,
  resetCamera,
  setup
} from './cameraSession.fakes'
import { useVideoSettingsStore } from './videoSettingsStore'

beforeEach(resetCamera)

describe('trocar de câmera', () => {
  it('sem câmera ligada só guarda a escolha', async () => {
    await setup().camera.setDevice('cam-2')
    expect(useVideoSettingsStore.getState().cameraId).toBe('cam-2')
    expect(openCamera).not.toHaveBeenCalled()
  })

  it('ao vivo, sem efeito: troca a track publicada e para a câmera antiga', async () => {
    const { camera, media, shown, on } = setup()
    const old = await on()
    const next = fakeStream()
    openCamera.mockResolvedValue(next)
    await camera.setDevice('cam-2')
    expect(openCamera).toHaveBeenLastCalledWith('cam-2')
    expect(media.replaceCamera).toHaveBeenCalledWith(next)
    expect(allStopped(old)).toBe(true)
    expect(allStopped(next)).toBe(false)
    expect(shown()).toBe(next)
  })

  it('ao vivo, com efeito: o pipeline troca a fonte e nada é republicado', async () => {
    blur()
    const { camera, media, shown, on } = setup()
    await on()
    const next = fakeStream()
    openCamera.mockResolvedValue(next)
    await camera.setDevice('cam-2')
    expect(pipelines[0].setSource).toHaveBeenCalledWith(next)
    expect(media.replaceCamera).not.toHaveBeenCalled()
    expect(shown()).toBe(pipelines[0].stream)
  })

  it('câmera que não abre: avisa, mantém a atual e volta a escolha', async () => {
    const { camera, shown, on } = setup()
    const old = await on()
    openCamera.mockRejectedValue(new Error('ocupada'))
    await camera.setDevice('cam-2')
    expect(useVideoSettingsStore.getState().cameraId).toBe('')
    expect(shown()).toBe(old)
    expect(allStopped(old)).toBe(false)
    expect(showToast.error).toHaveBeenCalledWith(expect.stringMatching(/câmera/))
  })

  it('falha ao publicar a nova: para a nova, mantém a atual', async () => {
    const { camera, media, shown, on } = setup()
    const old = await on()
    const next = fakeStream()
    openCamera.mockResolvedValue(next)
    media.replaceCamera.mockRejectedValueOnce(new Error('x'))
    await camera.setDevice('cam-2')
    expect(allStopped(next)).toBe(true)
    expect(allStopped(old)).toBe(false)
    expect(shown()).toBe(old)
  })

  it('a câmera nova chega depois de a chamada acabar: é parada', async () => {
    const { camera, leave, on } = setup()
    await on()
    const opening = Promise.withResolvers<MediaStream>()
    openCamera.mockReturnValue(opening.promise)
    const changing = camera.setDevice('cam-2')
    await flush() // a troca já começou a abrir a câmera nova
    leave()
    const next = fakeStream()
    opening.resolve(next)
    await changing
    expect(allStopped(next)).toBe(true)
  })
})
