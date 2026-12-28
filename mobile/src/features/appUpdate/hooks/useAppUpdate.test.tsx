import { act, renderHook } from '@testing-library/react-native'
import { AppState } from 'react-native'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { fetchUpdateManifest } from '../api/updateManifest'
import { cleanupApks, downloadApk, openInstaller } from '../lib/apkInstaller'
import { CHECK_INTERVAL_MS } from '../lib/appUpdate'
import { useAppUpdateStore } from '../store/appUpdateStore'
import { useAppUpdate } from './useAppUpdate'

jest.mock('../api/updateManifest', () => ({ fetchUpdateManifest: jest.fn() }))
jest.mock('../lib/apkInstaller', () => ({ downloadApk: jest.fn(), cleanupApks: jest.fn(), openInstaller: jest.fn(() => Promise.resolve()) }))
const mockDev = { value: false }
jest.mock('../lib/installedVersion', () => ({ installedVersionCode: () => 10, isDevBuild: () => mockDev.value }))
jest.mock('react-native/Libraries/AppState/AppState', () => {
  const listeners: ((s: string) => void)[] = []
  return {
    __esModule: true,
    default: {
      currentState: 'active',
      addEventListener: jest.fn((_: string, l: (s: string) => void) => (listeners.push(l), { remove: () => listeners.splice(listeners.indexOf(l), 1) })),
      emit: (s: string) => listeners.forEach((l) => l(s))
    }
  }
})

const APK = 'https://github.com/hugoemannuel/concord/releases/download/android/salinha.apk'
const v11 = { versionCode: 11, apk: APK }
const URI = 'content://salinha/cache/salinha-11.apk'
const fetchMock = fetchUpdateManifest as jest.Mock
const downloadMock = downloadApk as jest.Mock
const appState = AppState as unknown as { emit: (s: string) => void; currentState: string }
const emit = (s: string) => {
  appState.currentState = s
  appState.emit(s)
}
const hourAgo = () => Date.now() - CHECK_INTERVAL_MS - 1

const mounted: { unmount: () => unknown }[] = []
async function mount() {
  const hook = await renderHook(() => useAppUpdate())
  mounted.push(hook)
  return hook
}

/** Monta o hook com o app aberto (a conferência da abertura já passou e não achou nada). */
async function mountOpenApp() {
  fetchMock.mockResolvedValueOnce(null)
  const hook = await mount()
  await act(async () => {})
  fetchMock.mockClear()
  return hook
}

afterEach(async () => {
  await act(async () => mounted.splice(0).forEach((h) => h.unmount()))
})

beforeEach(() => {
  jest.clearAllMocks()
  fetchMock.mockReset()
  useAppUpdateStore.setState(useAppUpdateStore.getInitialState(), true)
  useCallSessionStore.setState({ phase: 'idle' })
  downloadMock.mockResolvedValue(URI)
  appState.currentState = 'active'
  mockDev.value = false
})

describe('useAppUpdate', () => {
  it('ao abrir o app com versão nova: baixa e abre o instalador, sem perguntar', async () => {
    fetchMock.mockResolvedValue(v11)
    await mount()
    await act(async () => {})
    expect(downloadMock).toHaveBeenCalledWith(v11)
    expect(openInstaller).toHaveBeenCalledWith(URI)
    expect(useAppUpdateStore.getState().offer).toBeNull()
  })

  it('com o app aberto: volta para ele e recebe a oferta, sem baixar', async () => {
    await mountOpenApp()
    useAppUpdateStore.setState({ lastCheckAt: hourAgo() })
    fetchMock.mockResolvedValue(v11)
    await act(async () => emit('active'))
    expect(useAppUpdateStore.getState().offer).toEqual(v11)
    expect(downloadMock).not.toHaveBeenCalled()
  })

  it('versão obrigatória: ao abrir já baixa e bloqueia; com o app aberto, bloqueia e espera o toque', async () => {
    const required = { ...v11, minVersionCode: 11 }
    await mountOpenApp()
    useAppUpdateStore.setState({ lastCheckAt: hourAgo(), offer: v11 })
    fetchMock.mockResolvedValue(required)
    await act(async () => emit('active'))
    expect(useAppUpdateStore.getState()).toMatchObject({ required, offer: null })
    expect(downloadMock).not.toHaveBeenCalled()
    await mount()
    await act(async () => {})
    expect(downloadMock).toHaveBeenCalledWith(required)
  })

  it('"Atualizar" baixa e abre o instalador', async () => {
    const { result } = await mountOpenApp()
    useAppUpdateStore.setState({ offer: v11 })
    await act(async () => result.current.accept())
    expect(downloadMock).toHaveBeenCalledWith(v11)
    expect(openInstaller).toHaveBeenCalledWith(URI)
    expect(useAppUpdateStore.getState().offer).toBeNull()
  })

  it('"Agora não" vale para aquela versão', async () => {
    await mountOpenApp()
    useAppUpdateStore.setState({ offer: v11 })
    await act(async () => useAppUpdateStore.getState().dismiss())
    useAppUpdateStore.setState({ lastCheckAt: hourAgo() })
    fetchMock.mockResolvedValue(v11)
    await act(async () => emit('active'))
    expect(useAppUpdateStore.getState().offer).toBeNull()
  })

  it('em chamada, o instalador espera a chamada acabar', async () => {
    useCallSessionStore.setState({ phase: 'active' })
    fetchMock.mockResolvedValue(v11)
    await mount()
    await act(async () => {})
    expect(downloadMock).toHaveBeenCalled()
    expect(openInstaller).not.toHaveBeenCalled()
    await act(async () => useCallSessionStore.setState({ phase: 'idle' }))
    expect(openInstaller).toHaveBeenCalledWith(URI)
  })

  it('download falha: estado "failed"', async () => {
    fetchMock.mockResolvedValue(v11)
    downloadMock.mockRejectedValue(new Error('UnableToDownload'))
    await mount()
    await act(async () => {})
    expect(useAppUpdateStore.getState().status).toBe('failed')
    expect(openInstaller).not.toHaveBeenCalled()
  })

  it('voltar ao app 10 minutos depois de conferir não consulta de novo', async () => {
    await mountOpenApp()
    useAppUpdateStore.setState({ lastCheckAt: Date.now() - 10 * 60_000 })
    await act(async () => emit('active'))
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('não começa um segundo download com um em andamento', async () => {
    const { result } = await mountOpenApp()
    useAppUpdateStore.setState({ status: 'downloading', offer: v11 })
    await act(async () => result.current.accept())
    expect(downloadMock).not.toHaveBeenCalled()
  })

  it('download termina com o app em segundo plano: o instalador abre quando ele volta', async () => {
    fetchMock.mockResolvedValue(v11)
    let finish: (uri: string) => void = () => {}
    downloadMock.mockReturnValue(new Promise<string>((resolve) => (finish = resolve)))
    await mount()
    await act(async () => {})
    await act(async () => emit('background'))
    await act(async () => finish(URI))
    expect(openInstaller).not.toHaveBeenCalled()
    await act(async () => emit('active'))
    expect(openInstaller).toHaveBeenCalledWith(URI)
  })

  it('no build de desenvolvimento não confere nada', async () => {
    mockDev.value = true
    fetchMock.mockResolvedValue(v11)
    await mount()
    await act(async () => {})
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('limpa os APKs velhos depois de conferir', async () => {
    fetchMock.mockResolvedValue({ versionCode: 10, apk: APK })
    await mount()
    await act(async () => {})
    expect(cleanupApks).toHaveBeenCalledWith(null)
    jest.clearAllMocks()
    useAppUpdateStore.setState({ lastCheckAt: hourAgo() })
    fetchMock.mockResolvedValue(v11)
    await act(async () => emit('active'))
    expect(cleanupApks).toHaveBeenCalledWith(11)
  })
})
