import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { applyFavicon, readWebIcon, saveWebIcon } from '../lib/webFavicon'
import { useAppIconStore } from './appIconStore'

vi.mock('../lib/webFavicon', () => ({ applyFavicon: vi.fn(), readWebIcon: vi.fn(() => 'oceano'), saveWebIcon: vi.fn() }))
const toast = vi.hoisted(() => ({ error: vi.fn() }))
vi.mock('../../../shared/store/toastStore', () => ({ showToast: toast }))
const store = () => useAppIconStore.getState()

describe('appIconStore', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAppIconStore.setState({ icon: 'padrao' })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('no navegador: guarda na aba e troca o favicon', async () => {
    vi.stubGlobal('window', {})
    await store().load()
    expect(store().icon).toBe('oceano')
    await store().choose('neon')
    expect(store().icon).toBe('neon')
    expect(saveWebIcon).toHaveBeenCalledWith('neon')
    expect(applyFavicon).toHaveBeenCalledWith('neon')
  })

  it('no desktop quem guarda é o main; o favicon não entra', async () => {
    const appIcon = { get: vi.fn().mockResolvedValue('gibi'), set: vi.fn().mockResolvedValue('neon') }
    vi.stubGlobal('window', { api: { appIcon } })
    await store().load()
    expect(store().icon).toBe('gibi')
    await store().choose('neon')
    expect(appIcon.set).toHaveBeenCalledWith('neon')
    expect(store().icon).toBe('neon')
    expect(applyFavicon).not.toHaveBeenCalled()
    expect(readWebIcon).not.toHaveBeenCalled()
  })

  it('o main recusou ou falhou: volta ao que estava e avisa', async () => {
    const set = vi.fn().mockResolvedValueOnce(null).mockRejectedValueOnce(new Error('caiu'))
    vi.stubGlobal('window', { api: { appIcon: { get: vi.fn(), set } } })
    await store().choose('neon')
    await store().choose('neon')
    expect(store().icon).toBe('padrao')
    expect(toast.error).toHaveBeenCalledTimes(2)
  })
})
