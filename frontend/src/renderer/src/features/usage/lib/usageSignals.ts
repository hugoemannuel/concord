import type { StoreApi, UseBoundStore } from 'zustand'
import { DEFAULT_APP_ICON } from '../../../../../shared/appIcons'
import { gamePayloadFor, listeningPayloadFor } from '../../activity/lib/activityPrefs'
import { currentPrefs } from '../../activity/store/activityPrefsStore'
import { useListeningStore } from '../../activity/store/listeningStore'
import { usePresenceActivityStore } from '../../activity/store/presenceActivityStore'
import { useAppIconStore } from '../../appIcon/store/appIconStore'
import { useCallStore } from '../../call/store/callStore'
import { useLivePipStore } from '../../call/store/livePipStore'
import { useNoiseSuppressionStore } from '../../call/store/noiseSuppressionStore'
import { usePushToTalkStore } from '../../call/store/pushToTalkStore'
import { useVideoSettingsStore } from '../../call/store/videoSettingsStore'
import { useOverlayPrefsStore } from '../../overlay/store/overlayPrefsStore'
import { useProfileCardStore } from '../../profile/store/profileCardStore'
import { useProfileModalStore } from '../../profile/store/profileModalStore'
import { useRetrospectivaStore } from '../../retrospectiva/store/retrospectivaStore'
import { DEFAULT_THEME, isCustomThemeKey } from '../../settings/lib/themes'
import { useThemeStore } from '../../settings/store/themeStore'
import { useUIStore } from '../../../shared/store/uiStore'
import type { AppFeature } from './usageFeatures'

type AnyStore = Pick<UseBoundStore<StoreApi<unknown>>, 'subscribe'>

/** Uma função vista de fora, só lendo os stores: nenhum deles sabe da contagem. */
export interface UsageSignal {
  feature: AppFeature
  stores: AnyStore[]
  on: () => boolean
  /**
   * 'ato': conta quando liga (abriu o perfil, ligou a câmera).
   * 'estado': fica ligado o tempo todo (tema, ícone, jogo à mostra); conta uma
   * vez por dia, e só num minuto em que a pessoa mexeu no app.
   */
  kind: 'ato' | 'estado'
}

const inCall = (): boolean => useCallStore.getState().status === 'active'
const cameraOn = (): boolean => useCallStore.getState().localCameraStream !== null

const act = (feature: AppFeature, stores: AnyStore[], on: () => boolean): UsageSignal => ({ feature, stores, on, kind: 'ato' })
const state = (feature: AppFeature, stores: AnyStore[], on: () => boolean): UsageSignal => ({ feature, stores, on, kind: 'estado' })

export const USAGE_SIGNALS: UsageSignal[] = [
  act('camera', [useCallStore], cameraOn),
  act(
    'fundo_da_camera',
    [useCallStore, useVideoSettingsStore],
    () => cameraOn() && useVideoSettingsStore.getState().background.mode !== 'none'
  ),
  act('reducao_de_ruido', [useCallStore, useNoiseSuppressionStore], () => inCall() && useNoiseSuppressionStore.getState().enabled),
  act('apertar_para_falar', [useCallStore, usePushToTalkStore], () => inCall() && usePushToTalkStore.getState().mode === 'push'),
  // O overlay só existe por cima de um jogo, numa call.
  act(
    'overlay',
    [useCallStore, useOverlayPrefsStore, usePresenceActivityStore],
    () => inCall() && useOverlayPrefsStore.getState().enabled && usePresenceActivityStore.getState().detected !== null
  ),
  act('live_flutuante', [useLivePipStore], () => useLivePipStore.getState().userId !== null),
  act(
    'ver_perfil',
    [useProfileCardStore, useProfileModalStore],
    () => useProfileCardStore.getState().target !== null || useProfileModalStore.getState().target !== null
  ),
  act('troca_rapida', [useUIStore], () => useUIStore.getState().quickSwitcherOpen),
  act('retrospectiva', [useRetrospectivaStore], () => useRetrospectivaStore.getState().story !== null),
  state('tema', [useThemeStore], () => {
    const { preference, seasonal } = useThemeStore.getState()
    return !seasonal && preference !== DEFAULT_THEME && !isCustomThemeKey(preference)
  }),
  state('tema_proprio', [useThemeStore], () => isCustomThemeKey(useThemeStore.getState().preference)),
  state('icone_do_app', [useAppIconStore], () => useAppIconStore.getState().icon !== DEFAULT_APP_ICON),
  // Só que algo é mostrado a outras pessoas, nunca qual jogo ou música.
  state(
    'mostrar_jogo',
    [usePresenceActivityStore],
    () => gamePayloadFor(usePresenceActivityStore.getState().detected, currentPrefs(), Date.now()) !== null
  ),
  state(
    'mostrar_musica',
    [useListeningStore],
    () => listeningPayloadFor(useListeningStore.getState().detected, currentPrefs(), Date.now()) !== null
  )
]
