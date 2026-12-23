import { createScreenAudioShare, type ScreenAudioLink } from './screenAudioShare'

const SHARE = { url: 'wss://sala', token: 'jwt', videoTrackId: 'v1' }
const link = () => ({ close: jest.fn().mockResolvedValue(undefined) })

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((r) => (resolve = r))
  return { promise, resolve }
}

describe('som da minha transmissão', () => {
  it('abre com a faixa de vídeo da tela e fecha ao parar', async () => {
    const opened = link()
    const open = jest.fn().mockResolvedValue(opened)
    const share = createScreenAudioShare(open)
    await expect(share.start(SHARE)).resolves.toBe(true)
    expect(open).toHaveBeenCalledWith(SHARE)
    await share.stop()
    expect(opened.close).toHaveBeenCalledTimes(1)
    await share.stop()
    expect(opened.close).toHaveBeenCalledTimes(1)
  })

  it('o aparelho não deixa capturar o som: avisa quem chamou', async () => {
    const share = createScreenAudioShare(jest.fn().mockResolvedValue(null))
    await expect(share.start(SHARE)).resolves.toBe(false)
    await expect(share.stop()).resolves.toBeUndefined()
  })

  it('parou de transmitir enquanto o som ainda conectava: fecha ao abrir, sem deixar captura presa', async () => {
    const pending = deferred<ScreenAudioLink | null>()
    const opened = link()
    const share = createScreenAudioShare(() => pending.promise)
    const starting = share.start(SHARE)
    await share.stop()
    pending.resolve(opened)
    await expect(starting).resolves.toBe(true)
    expect(opened.close).toHaveBeenCalledTimes(1)
  })

  it('transmitir de novo fecha o som anterior', async () => {
    const [first, second] = [link(), link()]
    const share = createScreenAudioShare(jest.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second))
    await share.start(SHARE)
    await share.start(SHARE)
    expect(first.close).toHaveBeenCalledTimes(1)
    expect(second.close).not.toHaveBeenCalled()
  })
})
