import { beforeEach, describe, expect, it, vi } from 'vitest'

// A troca do vídeo da câmera ligada (outro aparelho, com ou sem fundo) e o que muda no meio dela.

vi.mock('../lib/rtc', () => ({ getCameraStream: vi.fn() }))
vi.mock('../lib/backgroundPipeline', () => ({ createBackgroundPipeline: vi.fn() }))
vi.mock('../../../shared/store/toastStore', () => ({ showToast: { error: vi.fn() } }))

import { showToast } from '../../../shared/store/toastStore'
import {
  allStopped,
  blur,
  fakeStream,
  flush,
  noBackground,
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

describe('desligar no meio da troca', () => {
  /** A câmera ligada, com a sala ainda trocando o vídeo dela; `finish` termina a troca. */
  // eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- dublê de teste
  async function swapping(start: (call: ReturnType<typeof setup>) => void) {
    const call = setup()
    const raw = await call.on()
    const sent = Promise.withResolvers<void>()
    call.media.replaceCamera.mockReturnValueOnce(sent.promise)
    start(call)
    await flush()
    expect(call.media.replaceCamera).toHaveBeenCalledTimes(1)
    return { ...call, raw, sent }
  }

  const toDevice =
    (next: MediaStream) =>
    ({ camera }: ReturnType<typeof setup>): void => {
      openCamera.mockResolvedValue(next)
      void camera.setDevice('cam-2')
    }

  it('regressão: trocando de aparelho, a câmera nova apaga na hora e não volta', async () => {
    const next = fakeStream()
    const { camera, media, shown, raw, sent } = await swapping(toDevice(next))
    void camera.toggle()
    expect(allStopped(next)).toBe(true) // sem esperar a sala
    await flush()
    expect(allStopped(raw)).toBe(true)
    media.unpublish.mockClear() // esse procurou a câmera antiga
    sent.resolve()
    await flush()
    expect(shown()).toBeNull()
    expect(media.unpublish.mock.calls).toEqual([[next]]) // na sala já podia estar a nova
  })

  it('regressão: a chamada que acaba no meio da troca também apaga a câmera nova', async () => {
    const next = fakeStream()
    const { shown, leave, sent } = await swapping(toDevice(next))
    leave()
    expect(allStopped(next)).toBe(true)
    sent.resolve()
    await flush()
    expect(shown()).toBeNull()
  })

  it('regressão: a troca que falha depois de desligar não avisa nem desfaz a escolha', async () => {
    const { camera, shown, sent } = await swapping(toDevice(fakeStream()))
    await camera.toggle()
    sent.reject(new Error('unable to replace an unpublished track'))
    await flush()
    expect(shown()).toBeNull()
    expect(showToast.error).not.toHaveBeenCalled()
    expect(useVideoSettingsStore.getState().cameraId).toBe('cam-2')
  })

  it('regressão: desligar e ligar de novo no meio da troca fica com a última', async () => {
    const next = fakeStream()
    const { camera, shown, on, sent } = await swapping(toDevice(next))
    await camera.toggle()
    const again = await on()
    sent.resolve()
    await flush()
    expect(shown()).toBe(again)
    expect(allStopped(again)).toBe(false)
    expect(allStopped(next)).toBe(true)
  })

  it('regressão: ligando o fundo, o vídeo com fundo sai da sala', async () => {
    const { camera, media, shown, raw, sent } = await swapping(blur)
    await camera.toggle()
    media.unpublish.mockClear()
    sent.resolve()
    await flush()
    expect(shown()).toBeNull()
    expect(allStopped(raw)).toBe(true)
    expect(pipelines[0].detach).toHaveBeenCalled()
    expect(media.unpublish.mock.calls).toEqual([[pipelines[0].stream]])
  })

  it('regressão: tirando o fundo, a câmera apaga na hora e sai da sala', async () => {
    blur()
    const { camera, media, shown, raw, sent } = await swapping(noBackground)
    await camera.toggle()
    const off = allStopped(raw) || pipelines[0].destroy.mock.calls.length > 0
    expect(off).toBe(true) // o pipeline para a câmera por trás dele
    media.unpublish.mockClear()
    sent.resolve()
    await flush()
    expect(shown()).toBeNull()
    expect(media.unpublish.mock.calls).toEqual([[raw]])
  })
})

describe('trocar enquanto a sala publica a câmera', () => {
  /** A câmera publicando, com o aparelho novo já pedido. */
  // eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- dublê de teste
  async function publishing() {
    const call = setup()
    const sent = Promise.withResolvers<void>()
    call.media.publishCamera.mockReturnValueOnce(sent.promise)
    const old = fakeStream()
    const next = fakeStream()
    openCamera.mockResolvedValueOnce(old).mockResolvedValueOnce(next)
    void call.camera.toggle()
    await flush()
    void call.camera.setDevice('cam-2')
    await flush()
    return { ...call, old, next, sent }
  }

  it('regressão: a câmera nova espera a antiga chegar para entrar no lugar dela', async () => {
    const { media, shown, old, next, sent } = await publishing()
    expect(media.replaceCamera).not.toHaveBeenCalled() // não acharia a antiga na sala
    expect(allStopped(old)).toBe(false)
    sent.resolve()
    await flush()
    expect(media.replaceCamera.mock.calls).toEqual([[next]])
    expect(shown()).toBe(next)
    expect(allStopped(old)).toBe(true)
    expect(allStopped(next)).toBe(false)
  })

  it('regressão: desligar nessa espera apaga as duas e nada entra na sala', async () => {
    const { camera, media, shown, old, next, sent } = await publishing()
    await camera.toggle()
    await flush()
    expect([allStopped(old), allStopped(next)]).toEqual([true, true])
    sent.resolve()
    await flush()
    expect(shown()).toBeNull()
    expect(media.replaceCamera).not.toHaveBeenCalled()
  })

  it('a antiga não foi publicada: a câmera desliga, com um aviso só', async () => {
    const { shown, next, sent } = await publishing()
    sent.reject(new Error('sem rota'))
    await flush()
    expect(shown()).toBeNull()
    expect(allStopped(next)).toBe(true)
    expect(showToast.error).toHaveBeenCalledTimes(1)
    expect(showToast.error).toHaveBeenCalledWith('Não foi possível transmitir a câmera.')
  })
})
