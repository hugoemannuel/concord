import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '../../auth/store/authStore'
import { useWindowActivityStore } from '../../../shared/store/windowActivityStore'
import { postUsage } from '../api/usage'
import { countUse } from './countUse'
import { FIRST_SEND_MS } from './usageCounter'
import { platformOf, startUsage } from './usageStart'

vi.hoisted(() => {
  const storage = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined }
  vi.stubGlobal('localStorage', storage)
  vi.stubGlobal('window', Object.assign(new EventTarget(), { localStorage: storage }))
})
vi.mock('../api/usage', () => ({ postUsage: vi.fn(async () => undefined) }))
vi.mock('../../observability/lib/telemetryContext', () => ({
  loadClientContext: async () => ({ os: 'Windows', app_version: '0.8.0', target: 'desktop' })
}))
vi.mock('./usageSignals', () => ({ USAGE_SIGNALS: [] }))

const post = vi.mocked(postUsage)
const window_ = (visible: boolean, focused: boolean): void =>
  useWindowActivityStore.getState().setActivity({ ...useWindowActivityStore.getState().activity, visible, focused })

beforeEach(() => {
  vi.useFakeTimers()
  post.mockClear()
  window_(true, true)
  useAuthStore.setState({ accessToken: null })
})
afterEach(() => {
  useAuthStore.setState({ accessToken: null })
  vi.useRealTimers()
})

describe('platformOf', () => {
  it('web ganha do sistema; sistema que não publicamos não conta', () => {
    expect(platformOf({ target: 'web', os: 'Android' })).toBe('web')
    expect(platformOf({ target: 'desktop', os: 'Windows' })).toBe('windows')
    expect(platformOf({ target: 'desktop', os: 'Linux' })).toBe('linux')
    expect(platformOf({ target: 'desktop', os: 'macOS' })).toBeNull()
  })
})

describe('startUsage', () => {
  it('só conta com login e com a pessoa mexendo na janela em foco', async () => {
    startUsage()
    window.dispatchEvent(new Event('pointerdown')) // sem login
    useAuthStore.setState({ accessToken: 'tok' })
    window_(true, false)
    window.dispatchEvent(new Event('keydown')) // janela atrás de outra
    await vi.advanceTimersByTimeAsync(FIRST_SEND_MS)
    expect(post).not.toHaveBeenCalled()

    window_(true, true)
    window.dispatchEvent(new Event('keydown'))
    countUse('abrir_plugin')
    window_(false, false) // foi para a bandeja: manda na hora
    await vi.advanceTimersByTimeAsync(0)
    expect(post).toHaveBeenCalledExactlyOnceWith({
      platform: 'windows',
      app_version: '0.8.0',
      minutes: 1,
      age_s: 0,
      uses: { abrir_plugin: 1 }
    })
  })

  it('saiu da conta: para de contar', async () => {
    useAuthStore.setState({ accessToken: 'tok' })
    countUse('abrir_plugin')
    useAuthStore.setState({ accessToken: null })
    countUse('abrir_plugin')
    window.dispatchEvent(new Event('pointerdown'))
    await vi.advanceTimersByTimeAsync(FIRST_SEND_MS)
    expect(post).not.toHaveBeenCalled()
  })
})
