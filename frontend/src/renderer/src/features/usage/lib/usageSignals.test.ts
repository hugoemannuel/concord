import { beforeEach, describe, expect, it, vi } from 'vitest'
import { create } from 'zustand'

vi.hoisted(() => {
  const storage = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined }
  vi.stubGlobal('localStorage', storage)
  vi.stubGlobal('window', Object.assign(new EventTarget(), { localStorage: storage }))
})
// Os stores grandes carregam mídia e rotas: aqui só importa o que a contagem lê.
vi.mock('../../chat/store/chatStore', () => ({ useChatStore: create(() => ({})) }))
vi.mock('../../call/store/callStore', () => ({ useCallStore: create(() => ({ status: 'idle', localCameraStream: null })) }))

import { useActivityPrefsStore } from '../../activity/store/activityPrefsStore'
import { usePresenceActivityStore } from '../../activity/store/presenceActivityStore'
import { useCallStore } from '../../call/store/callStore'
import { useNoiseSuppressionStore } from '../../call/store/noiseSuppressionStore'
import { useVideoSettingsStore } from '../../call/store/videoSettingsStore'
import { useThemeStore } from '../../settings/store/themeStore'
import { APP_FEATURES, type AppFeature } from './usageFeatures'
import { USAGE_SIGNALS } from './usageSignals'

const on = (): AppFeature[] => USAGE_SIGNALS.filter((s) => s.on()).map((s) => s.feature)

beforeEach(() => {
  useCallStore.setState({ status: 'idle', localCameraStream: null })
  useNoiseSuppressionStore.setState({ enabled: false })
  useVideoSettingsStore.setState({ background: { mode: 'none' } as never })
  usePresenceActivityStore.setState({ detected: null })
  useThemeStore.setState({ preference: 'escuro', seasonal: false })
})

describe('USAGE_SIGNALS', () => {
  it('app recém-instalado: nenhuma função aparece como usada', () => {
    expect(on()).toEqual([])
  })

  it('fundo da câmera só com a câmera ligada; ruído só em call', () => {
    useVideoSettingsStore.setState({ background: { mode: 'blur' } as never })
    useNoiseSuppressionStore.setState({ enabled: true })
    expect(on()).toEqual([])
    useCallStore.setState({ status: 'active', localCameraStream: {} as MediaStream })
    expect(on()).toEqual(['camera', 'fundo_da_camera', 'reducao_de_ruido'])
  })

  it('tema: o de Natal que entra sozinho não é escolha da pessoa', () => {
    useThemeStore.setState({ preference: 'natal', seasonal: true })
    expect(on()).toEqual([])
    useThemeStore.setState({ preference: 'claro', seasonal: false })
    expect(on()).toEqual(['tema'])
    useThemeStore.setState({ preference: 'custom-abc' })
    expect(on()).toEqual(['tema_proprio'])
  })

  it('jogo detectado mas escondido nas configurações não conta', () => {
    usePresenceActivityStore.setState({ detected: { name: 'Qualquer', startedAt: 1 } as never })
    expect(on()).toEqual(['mostrar_jogo'])
    useActivityPrefsStore.getState().setSharing(false)
    expect(on()).toEqual([])
  })

  it('toda função da lista tem quem conte', () => {
    const counted = new Set<string>([...USAGE_SIGNALS.map((s) => s.feature), 'abrir_plugin'])
    expect(APP_FEATURES.filter((f) => !counted.has(f))).toEqual([])
  })
})
