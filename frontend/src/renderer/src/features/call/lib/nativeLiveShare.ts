import type {
  NativeLiveAvailability,
  NativeLiveEnd,
  NativeLiveSource
} from '../../../../../shared/nativeLive'
import type { NativeLiveApi } from '../../../../../preload/nativeLiveApi'
import { getScreenToken } from '../api/calls'
import { LIVEKIT_URL } from '../../../shared/lib/config'
import { useNativeLiveStore } from '../store/nativeLiveStore'
import { useScreenAdaptStore } from '../store/screenAdaptStore'
import { noteEngineSkipped, whySkipped } from './liveEngineLog'
import type { CallMedia } from './livekit'
import { nativeLiveWanted } from './nativeLiveChoice'
import { NativeLivePreview } from './nativeLivePreview'
import { NativeLiveSession, type NativeStartResult } from './nativeLiveSession'
import { notifyScreenShareEnded } from './screenCleanup'
import { CHROMIUM_PROFILE, nativeProfile, type ScreenProfile } from './screenProfile'
import { loadScreenQuality, qualityFor, type ScreenShareQuality } from './screenShareQuality'
import { loadScreenSimulcast } from './screenSimulcast'
import { notePickedSource } from './windowAudio'

// A live da chamada pelo motor nativo, para quem compartilha a tela: tenta, e
// devolve se ficou no ar, se a pessoa desistiu no seletor ou se é para seguir pelo
// Chromium. No Windows (docs/adr/0135) a fonte vem do seletor do app e fica no
// main: se a sala trocar a live recomeça sozinha, e se o motor falhar o Chromium
// segue com a mesma fonte e a mesma qualidade, sem perguntar de novo.

export type NativeShareResult =
  | { status: 'started'; quality: ScreenShareQuality; stream: MediaStream | null }
  | { status: 'cancelled' }
  /** `quality`: a que o seletor mostrava; sem ela, o motor nem foi tentado. */
  | { status: 'fallback'; quality?: ScreenShareQuality }

/** O que o Chromium recebe da live nativa que caiu. */
export interface HandedOver {
  sourceId: string
  quality: ScreenShareQuality
}

/**
 * A live acabou sem ninguém pedir para parar, e agora: `nothing` = a fonte fechou ou
 * a permissão foi tirada; `chromium` = ele segue com a mesma fonte; `pickAgain` =
 * falta escolher a tela de novo, o que no seletor do app exige um clique.
 */
export type NativeLiveOutcome =
  | { next: 'nothing' }
  | ({ next: 'chromium' } & HandedOver)
  | { next: 'pickAgain'; needsClick: boolean }

export interface NativeShareRequest {
  callId: string
  /** A qualidade já perguntada (seletor do sistema); null = vem do seletor do app. */
  quality: ScreenShareQuality | null
  media: CallMedia
  /** A chamada ainda é a mesma (o seletor pode ficar aberto por muito tempo). */
  isCurrent: () => boolean
  /** Recomeçou, e a qualidade que vale agora é esta. */
  onQuality: (quality: ScreenShareQuality) => void
  onEnded: (outcome: NativeLiveOutcome) => void
}

/** A live nativa no ar (ou começando). */
export interface OnAir {
  bridge: NativeLiveApi
  callId: string
  media: CallMedia
  quality: ScreenShareQuality
  /** null = escolhida no seletor do sistema (Linux). */
  kind: NativeLiveSource['kind'] | null
  preview: NativeLivePreview | null
  session: NativeLiveSession | null
  /** Quando foi ao ar. */
  since: number
  restartedAt: number
  onQuality: NativeShareRequest['onQuality']
  onEnded: NativeShareRequest['onEnded']
}

/** A sala caiu de novo antes disso: recomeçar não adianta. */
const RESTART_GAP_MS = 60_000
/** No ar por tanto tempo, a live deu certo, mesmo que o motor caia depois. */
const STEADY_MS = 5 * 60_000

let current: OnAir | null = null

const store = useNativeLiveStore
const wanted = (): boolean => nativeLiveWanted(store.getState())
export const profileHere = (): ScreenProfile =>
  nativeProfile(store.getState().availability?.encoders ?? [])

export async function tryNativeLive(request: NativeShareRequest): Promise<NativeShareResult> {
  const bridge = window.api?.nativeLive
  const availability = bridge ? await availabilityInTime() : null
  if (!bridge) return { status: 'fallback' }
  if (!availability?.available) return skipEngine(availability)
  return availability.picker ? shareFromPicker(bridge, request) : shareFromPortal(bridge, request)
}

/** A live vai direto pelo Chromium: anota por quê. */
function skipEngine(availability: NativeLiveAvailability | null): NativeShareResult {
  const why = whySkipped({ ...store.getState(), availability })
  if (why) noteEngineSkipped(why)
  return { status: 'fallback' }
}

/** O seletor (o do app e o do Chromium) só abre com um clique de até 5 s atrás. */
const CLICK_LASTS_MS = 3000

/** O que a placa faz; null = ela não respondeu a tempo, e esta live vai pelo Chromium. */
function availabilityInTime(): Promise<NativeLiveAvailability | null> {
  const late = new Promise<null>((resolve) => setTimeout(() => resolve(null), CLICK_LASTS_MS))
  return Promise.race([store.getState().load(), late])
}

async function shareFromPortal(
  bridge: NativeLiveApi,
  request: NativeShareRequest
): Promise<NativeShareResult> {
  if (!request.quality || !wanted()) return { status: 'fallback' }
  return goOnAir(onAirFor(bridge, request, request.quality, null))
}

/** Windows: o seletor do app abre antes de decidir o motor (a pausa de um que falhou pode acabar nele). */
async function shareFromPicker(
  bridge: NativeLiveApi,
  request: NativeShareRequest
): Promise<NativeShareResult> {
  const pick = await bridge.pick()
  if (pick.status === 'missing') throw new Error('fonte não encontrada')
  if (pick.status === 'cancelled' || !request.isCurrent()) return { status: 'cancelled' }
  if (!wanted()) {
    await handOver(bridge)
    return skipEngine(store.getState().availability)
  }
  const quality = loadScreenQuality(profileHere())
  return goOnAir(onAirFor(bridge, request, quality, pick.kind))
}

function onAirFor(
  bridge: NativeLiveApi,
  { callId, media, onQuality, onEnded }: NativeShareRequest,
  quality: ScreenShareQuality,
  kind: OnAir['kind']
): OnAir {
  const preview = kind && new NativeLivePreview((on) => bridge.setPreview(on))
  const live = { session: null, since: Infinity, restartedAt: -Infinity }
  return { bridge, callId, media, onQuality, onEnded, quality, kind, preview, ...live }
}

async function goOnAir(onAir: OnAir): Promise<NativeShareResult> {
  current = onAir
  const result = await begin(onAir, false)
  // Parou (ou a chamada acabou) enquanto o seletor estava aberto.
  if (current !== onAir) return { status: 'cancelled' }
  if (result === 'started') {
    onAir.since = Date.now()
    return { status: 'started', quality: onAir.quality, stream: onAir.preview?.stream ?? null }
  }
  release(onAir)
  if (result === 'cancelled') return { status: 'cancelled' }
  noteFault(onAir)
  await handOver(onAir.bridge)
  return { status: 'fallback', quality: chromiumQuality(onAir) }
}

/** A mesma qualidade, até onde o Chromium vai. */
const chromiumQuality = ({ quality }: OnAir): ScreenShareQuality =>
  qualityFor(quality, CHROMIUM_PROFILE)

const SURFACE = { window: 'window', screen: 'monitor' } as const

/** Uma sessão do helper para esta live; as anteriores dela deixam de valer. */
async function begin(onAir: OnAir, resume: boolean): Promise<NativeStartResult> {
  onAir.session?.detach()
  const session: NativeLiveSession = new NativeLiveSession(
    {
      bridge: onAir.bridge,
      url: LIVEKIT_URL,
      token: () => getScreenToken(onAir.callId),
      simulcast: loadScreenSimulcast() !== 'off',
      profile: profileHere(),
      surface: onAir.kind && SURFACE[onAir.kind],
      resume,
      onPreview: (image) => onAir.preview?.push(image),
      onView: (view) => useScreenAdaptStore.getState().setView(view),
      onEnded: (end) => {
        if (onAir.session === session) void onSessionEnded(onAir, end)
      }
    },
    onAir.quality
  )
  onAir.session = session
  const result = await session.start()
  if (current !== onAir || onAir.session !== session) return 'cancelled'
  if (result === 'started') {
    // Sem lugar na placa, a live saiu pelo processador: valem os limites dele.
    onAir.quality = session.quality
    store.setState({ live: session.profile })
    onAir.media.setNativeScreen(session)
    onAir.preview?.renew()
  }
  return result
}

async function onSessionEnded(onAir: OnAir, end: NativeLiveEnd): Promise<void> {
  if (end === 'clean') {
    store.getState().noteGood()
    return finish(onAir, { next: 'nothing' })
  }
  // A sala caiu, o motor não: a mesma live de novo.
  const again = Date.now() - onAir.restartedAt > RESTART_GAP_MS
  if (end === 'dropped' && onAir.kind && again) {
    onAir.restartedAt = Date.now()
    onAir.session?.noteRestart()
    await renewLive(onAir, true)
    return
  }
  return fallBack(onAir)
}

/**
 * A mesma live num helper novo: com a fonte que já estava no ar (`resume`) ou com outra, que o
 * main guardou ou que o sistema vai perguntar (nativeLiveSwitch).
 */
export async function renewLive(onAir: OnAir, resume: boolean): Promise<NativeStartResult> {
  const result = await begin(onAir, resume)
  if (result === 'started') onAir.onQuality(onAir.quality)
  if (result === 'failed') await fallBack(onAir)
  return result
}

/** Não dá para seguir pelo motor nativo: o Chromium assume, com a mesma fonte se houver. */
async function fallBack(onAir: OnAir): Promise<void> {
  noteFault(onAir)
  const sourceId = await handOver(onAir.bridge)
  // Parei nesse meio tempo: a fonte entregue não pode valer para a próxima live.
  if (sourceId && current !== onAir) return notifyScreenShareEnded()
  if (sourceId) finish(onAir, { next: 'chromium', sourceId, quality: chromiumQuality(onAir) })
  else finish(onAir, { next: 'pickAgain', needsClick: onAir.kind !== null })
}

export function finish(onAir: OnAir, outcome: NativeLiveOutcome): void {
  if (current !== onAir) return
  release(onAir)
  onAir.onEnded(outcome)
}

function release(onAir: OnAir): void {
  current = null
  store.setState({ live: null })
  onAir.media.setNativeScreen(null)
  onAir.preview?.stop()
}

/** Falhas seguidas do motor o deixam de fora por um tempo; da rede ou da janela, não contam. */
function noteFault(onAir: OnAir): void {
  onAir.session?.noteFall()
  if (!onAir.session?.engineFault) return
  if (Date.now() - onAir.since > STEADY_MS) store.getState().noteGood()
  store.getState().noteFault()
}

/** A fonte guardada no main passa para o próximo getDisplayMedia; null = não há (Linux). */
async function handOver(bridge: NativeLiveApi): Promise<string | null> {
  const sourceId = await bridge.handOver().catch(() => null)
  if (sourceId) notePickedSource(sourceId)
  return sourceId
}

/** A minha live está saindo pelo helper agora (inclusive recomeçando em outra sala). */
export function nativeLiveActive(): boolean {
  return current !== null && store.getState().live !== null
}

export const liveOnAir = (): OnAir | null => (nativeLiveActive() ? current : null)

/** Troca de degrau escolhida pela pessoa; devolve o que vale (null = a live não é nativa). */
export function setNativeLiveQuality(quality: ScreenShareQuality): ScreenShareQuality | null {
  if (!current || !nativeLiveActive()) return null
  current.session?.setQuality(quality)
  current.quality = current.session?.quality ?? quality
  return current.quality
}

/** Para a live nativa, se houver (sem ela, nada a fazer). */
export function stopNativeLive(media: CallMedia | null): void {
  const onAir = current
  if (!onAir) return
  current = null
  if (onAir.session?.live) store.getState().noteGood()
  store.setState({ live: null })
  onAir.session?.stop()
  onAir.preview?.stop()
  media?.setNativeScreen(null)
}

/**
 * Conectei a uma sala de voz (a primeira, a mesma de novo ou outra): a live
 * nativa vai junto. Mesma chamada: o helper tem a própria conexão e segue no ar;
 * outra chamada: recomeça nela com a mesma fonte.
 */
export function followNativeLive(media: CallMedia, callId: string): void {
  // Já pergunta ao helper o que a placa faz, para o seletor abrir sem espera.
  void store.getState().load()
  const onAir = current
  if (!onAir) return
  onAir.media = media
  // Ainda começando, na chamada antiga: desiste (a pessoa ainda não estava no ar).
  if (onAir.callId !== callId && !nativeLiveActive()) return stopNativeLive(media)
  if (onAir.callId === callId) {
    if (onAir.session?.live) media.setNativeScreen(onAir.session)
    return
  }
  onAir.callId = callId
  if (onAir.kind) return void renewLive(onAir, true)
  onAir.session?.stop()
  finish(onAir, { next: 'pickAgain', needsClick: false })
}

/** Linux: a minha prévia é a minha tela vinda do servidor (camada de baixo). */
export function nativeLivePreview(
  screenStreams: Record<string, MediaStream>,
  meId: string | null
): { localScreenStream: MediaStream | null } | null {
  if (!nativeLiveActive() || !meId || current?.preview) return null
  return { localScreenStream: screenStreams[meId] ?? null }
}
