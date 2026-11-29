import { describe, expect, it, vi } from 'vitest'
import { logGpuStatus } from './gpuLog'

describe('logGpuStatus', () => {
  it('aguarda o processo GPU inicializar antes de ler getGPUFeatureStatus', async () => {
    const order: string[] = []
    let release!: () => void
    const waitGpu = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          release = () => {
            order.push('gpu-ready')
            resolve()
          }
        })
    )
    const status = vi.fn(() => {
      order.push('status')
      return { video_decode: 'enabled', video_encode: 'enabled' }
    })
    const log = vi.fn()

    const pending = logGpuStatus({ waitGpu, status, extra: ' hevc_receive=off', log })
    await Promise.resolve()
    expect(status).not.toHaveBeenCalled()

    release()
    await pending
    expect(order).toEqual(['gpu-ready', 'status'])
    expect(log).toHaveBeenCalledWith('video_decode=enabled video_encode=enabled hevc_receive=off')
  })

  it('ainda registra o status se getGPUInfo falhar', async () => {
    const log = vi.fn()
    await logGpuStatus({
      waitGpu: async () => Promise.reject(new Error('gpu timeout')),
      status: () => ({ video_decode: 'disabled_software', video_encode: 'disabled_software' }),
      extra: '',
      log
    })
    expect(log).toHaveBeenCalledWith('video_decode=disabled_software video_encode=disabled_software')
  })
})
