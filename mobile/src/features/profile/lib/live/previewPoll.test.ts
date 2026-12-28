import { ApiError } from '../../../../shared/api/client'
import { pollScreenPreview } from './previewPoll'

const flush = (ms: number) => jest.advanceTimersByTimeAsync(ms)

describe('pollScreenPreview', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  it('insiste rápido até a primeira foto e depois busca a cada 5 s', async () => {
    const fetch = jest.fn().mockResolvedValueOnce({ image: null }).mockResolvedValue({ image: 'abc' })
    const onImage = jest.fn()
    const stop = pollScreenPreview({ fetch, onImage, onEnded: jest.fn() })
    await flush(0)
    expect(onImage).not.toHaveBeenCalled()
    await flush(1_500)
    expect(onImage).toHaveBeenCalledWith('abc')
    await flush(4_900)
    expect(fetch).toHaveBeenCalledTimes(2)
    await flush(200)
    expect(fetch).toHaveBeenCalledTimes(3)
    stop()
    await flush(20_000)
    expect(fetch).toHaveBeenCalledTimes(3)
  })

  it('transmissão acabou (404): avisa e para; queda de rede: tenta de novo', async () => {
    const onEnded = jest.fn()
    const fetch = jest.fn().mockRejectedValueOnce(new Error('sem rede')).mockRejectedValue(new ApiError(404, 'x'))
    pollScreenPreview({ fetch, onImage: jest.fn(), onEnded })
    await flush(1_500)
    expect(onEnded).toHaveBeenCalledTimes(1)
    await flush(20_000)
    expect(fetch).toHaveBeenCalledTimes(2)
  })
})
