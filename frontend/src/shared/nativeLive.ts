// Live pelo motor nativo (docs/adr/0031 e 0135): o helper concord-live publica
// a tela direto no LiveKit. Tipos e validação dos eventos que ele manda (um JSON
// por linha no stdout); o main repassa ao renderer só o que passou por aqui.

/** Degrau da live: caixa máxima, fps e teto de bitrate (screenShareQuality.ts). */
export interface NativeLiveQuality {
  width: number
  height: number
  fps: number
  maxBitrate: number
}

type NativeLiveChosenCodec = 'av1' | 'h265' | 'h264'
/** VP9 = no processador, quando a placa não codifica nada; ninguém o escolhe. */
export type NativeLiveVideoCodec = NativeLiveChosenCodec | 'vp9'
export type NativeLiveCodec = 'auto' | NativeLiveChosenCodec

/** O pedido do renderer. Nunca diz a fonte: quem guarda a escolhida é o main. */
export interface NativeLiveStart {
  url: string
  token: string
  quality: NativeLiveQuality
  /** Camada extra de 720p30 por baixo. */
  simulcast: boolean
  /** Som da tela (tudo menos a Salinha). */
  audio: boolean
  codec: NativeLiveCodec
  /** Imagens pequenas da própria live (evento `preview`), sem baixá-la do servidor. */
  preview: boolean
  /** A mesma live de novo, com a fonte que já estava no ar (a sala de voz trocou). */
  resume: boolean
}

/** Retângulo em pixels físicos. */
export interface NativeLiveBounds {
  x: number
  y: number
  width: number
  height: number
}

export type NativeLiveSource =
  { kind: 'window'; hwnd: number } | { kind: 'screen'; index: number; bounds?: NativeLiveBounds }

/** O `start` que o main manda ao helper: o pedido do renderer e o que só o main sabe. */
export interface NativeLiveCommand extends Omit<NativeLiveStart, 'resume'> {
  /** Só no Windows (no Linux o seletor é o do sistema). */
  source?: NativeLiveSource
  /** Borda amarela do Windows em volta do que está sendo capturado. */
  border?: boolean
  /** Processo da Salinha: fica fora do som da tela. */
  appPid?: number
}

/** O que a pessoa fez no seletor do app; o id da fonte fica no main. */
export type NativeLivePick =
  | { status: 'picked'; kind: NativeLiveSource['kind'] }
  | { status: 'cancelled' }
  /** A fonte sumiu (janela fechada) entre escolher e começar. */
  | { status: 'missing' }

/** Um codificador desta máquina, segundo o helper (`concord-live capacidades`). */
export interface NativeLiveEncoder {
  codec: NativeLiveVideoCodec
  hardware: boolean
  maxWidth: number
  maxHeight: number
  /** A quantos fps ele vai no maior tamanho. */
  maxFps: number
}

/** O maior vídeo de uma live, e a quantos fps ele vai. */
export interface NativeLiveMax {
  width: number
  height: number
  fps: number
}

export type NativeLiveErrorCode =
  | 'bad_command'
  | 'capture_denied'
  | 'capture_failed'
  /** O codificador ou a placa parou (o motor não segue). */
  | 'encoder_failed'
  | 'connect_failed'
  | 'publish_failed'
  /** O processo não abriu ou morreu sem dizer por quê (o main inventa este). */
  | 'helper_failed'

export type NativeLiveEvent =
  | { event: 'capturing'; width: number; height: number }
  /** `max`: até onde vai o codificador que abriu (o helper do Linux não diz). */
  | {
      event: 'published'
      codec: string
      audio: boolean
      max?: NativeLiveMax
      /** A placa que codifica e os codificadores tentados antes (só telemetria, ADR 0136). */
      gpu?: string
      refused?: string[]
    }
  | { event: 'stats'; stats: Record<string, unknown>[] }
  /** Uma imagem pequena da própria live (JPEG em base64). */
  | { event: 'preview'; jpeg: string; width: number; height: number }
  /** A janela transmitida foi minimizada (a imagem para) ou voltou. */
  | { event: 'source'; minimized: boolean }
  | { event: 'capabilities'; supported: boolean; encoders: NativeLiveEncoder[] }
  | { event: 'error'; code: NativeLiveErrorCode; message: string }
  | { event: 'ended'; reason: string }

/** Por que o motor nativo não serve neste Windows (telemetria, ADR 0136). */
export type NativeLiveMissing =
  'sem helper' | 'windows antigo' | 'borda amarela' | 'helper não respondeu'

/** O que o main sabe do motor nativo nesta máquina. */
export interface NativeLiveAvailability {
  /** Helper presente e plataforma suportada. */
  available: boolean
  /**
   * Liga sozinho, sem a pessoa escolher: sempre no Windows; no Linux, só com placas
   * NVIDIA (o Chromium codificaria no processador).
   */
  auto: boolean
  /** A fonte é escolhida no modal do app e a prévia vem do helper (Windows). */
  picker: boolean
  /** O que a máquina codifica; vazio = o helper não diz (Linux). */
  encoders: NativeLiveEncoder[]
  /** A placa não respondeu a tempo: não é um "não", e vale perguntar de novo. */
  late?: boolean
  /** Só no Windows e sem o motor: o motivo. */
  why?: NativeLiveMissing
}

export const NATIVE_LIVE_UNAVAILABLE: NativeLiveAvailability = {
  available: false,
  auto: false,
  picker: false,
  encoders: []
}

/**
 * Como uma live acabou: `clean` = a pessoa (ou o moderador) parou, `dropped` = a
 * sala caiu (dá para recomeçar), `failed` = o motor falhou (segue o Chromium).
 */
export type NativeLiveEnd = 'clean' | 'dropped' | 'failed'

const ENDS: Record<string, NativeLiveEnd> = {
  stopped: 'clean',
  capture_ended: 'clean',
  // Permissão tirada ou removido por um moderador.
  removed: 'clean',
  disconnected: 'dropped'
}

export const nativeLiveEnd = (reason: string): NativeLiveEnd => ENDS[reason] ?? 'failed'

type Raw = Record<string, unknown>

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value)
const isString = (value: unknown): value is string => typeof value === 'string'
const isObject = (value: unknown): value is Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const ERROR_CODES = new Set<string>([
  'bad_command',
  'capture_denied',
  'capture_failed',
  'encoder_failed',
  'connect_failed',
  'publish_failed',
  'helper_failed'
])

const CHOSEN_CODECS: ReadonlySet<unknown> = new Set(['av1', 'h265', 'h264'])
const CODECS: ReadonlySet<unknown> = new Set([...CHOSEN_CODECS, 'vp9'])
/** Uma prévia tem dezenas de KB; muito acima disso não é prévia. */
const MAX_PREVIEW_CHARS = 2_000_000
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/

const isSide = (value: unknown): value is number => isNumber(value) && value > 0

function parseEncoder(raw: unknown): NativeLiveEncoder[] {
  if (!isObject(raw) || !CODECS.has(raw.codec)) return []
  if (!isSide(raw.maxWidth) || !isSide(raw.maxHeight) || !isSide(raw.maxFps)) return []
  return [
    {
      codec: raw.codec as NativeLiveVideoCodec,
      hardware: raw.hardware === true,
      maxWidth: raw.maxWidth,
      maxHeight: raw.maxHeight,
      maxFps: raw.maxFps
    }
  ]
}

function parsePreview(raw: Raw): NativeLiveEvent | null {
  const { jpeg, width, height } = raw
  if (!isString(jpeg) || jpeg.length > MAX_PREVIEW_CHARS || !BASE64.test(jpeg)) return null
  return isSide(width) && isSide(height) ? { event: 'preview', jpeg, width, height } : null
}

function parseMax(max: unknown): { max?: NativeLiveMax } {
  if (!isObject(max) || !isSide(max.width) || !isSide(max.height) || !isSide(max.fps)) return {}
  return { max: { width: max.width, height: max.height, fps: max.fps } }
}

/** Nomes de placa e codificador, para a telemetria: poucos e curtos. */
const MAX_NAME = 100
const MAX_REFUSED = 6

function parseEngine({ gpu, refused }: Raw): { gpu?: string; refused?: string[] } {
  const names = Array.isArray(refused) ? refused.filter(isString).slice(0, MAX_REFUSED) : []
  return {
    ...(isString(gpu) && gpu ? { gpu: gpu.slice(0, MAX_NAME) } : {}),
    ...(names.length > 0 ? { refused: names.map((name) => name.slice(0, MAX_NAME)) } : {})
  }
}

function parsePublished(raw: Raw): NativeLiveEvent | null {
  const { codec, audio, max } = raw
  if (!isString(codec)) return null
  return {
    event: 'published',
    codec,
    audio: audio === true,
    ...parseMax(max),
    ...parseEngine(raw)
  }
}

const PARSERS: Record<string, (raw: Raw) => NativeLiveEvent | null> = {
  capturing: (raw) =>
    isNumber(raw.width) && isNumber(raw.height)
      ? { event: 'capturing', width: raw.width, height: raw.height }
      : null,
  published: parsePublished,
  stats: (raw) =>
    Array.isArray(raw.stats) ? { event: 'stats', stats: raw.stats.filter(isObject) } : null,
  preview: parsePreview,
  source: (raw) => ({ event: 'source', minimized: raw.minimized === true }),
  capabilities: (raw) => ({
    event: 'capabilities',
    supported: raw.supported === true,
    encoders: Array.isArray(raw.encoders) ? raw.encoders.flatMap(parseEncoder) : []
  }),
  error: (raw) =>
    isString(raw.code) && ERROR_CODES.has(raw.code)
      ? {
          event: 'error',
          code: raw.code as NativeLiveErrorCode,
          message: isString(raw.message) ? raw.message : ''
        }
      : null,
  ended: (raw) => ({ event: 'ended', reason: isString(raw.reason) ? raw.reason : 'unknown' })
}

/** Uma linha do stdout do helper; null = não é um evento conhecido (log perdido, lixo). */
export function parseNativeLiveEvent(line: string): NativeLiveEvent | null {
  let raw: unknown
  try {
    raw = JSON.parse(line)
  } catch {
    return null
  }
  if (!isObject(raw) || !isString(raw.event)) return null
  return PARSERS[raw.event]?.(raw) ?? null
}

const MAX_FPS = 60

/** Degrau vindo do renderer (IPC): só números inteiros no intervalo que o helper aceita. */
export function parseNativeLiveQuality(value: unknown): NativeLiveQuality | null {
  if (!isObject(value)) return null
  const { width, height, fps, maxBitrate } = value
  const sides = [width, height].every((side) => Number.isInteger(side) && (side as number) >= 2)
  const rate = Number.isInteger(fps) && (fps as number) >= 1 && (fps as number) <= MAX_FPS
  const bits = Number.isInteger(maxBitrate) && (maxBitrate as number) > 0
  if (!sides || !rate || !bits) return null
  return { width, height, fps, maxBitrate } as NativeLiveQuality
}

/**
 * Pedido de live vindo do renderer: endereço, token e degrau. Fonte, borda ou
 * processo que venham junto são ignorados: quem preenche isso é o main.
 */
export function parseNativeLiveStart(value: unknown): NativeLiveStart | null {
  if (!isObject(value) || !isString(value.url) || !isString(value.token) || !value.token)
    return null
  if (!/^wss?:\/\//.test(value.url)) return null
  const quality = parseNativeLiveQuality(value.quality)
  if (!quality) return null
  return {
    url: value.url,
    token: value.token,
    quality,
    simulcast: value.simulcast === true,
    audio: value.audio === true,
    codec: CHOSEN_CODECS.has(value.codec) ? (value.codec as NativeLiveCodec) : 'auto',
    preview: value.preview === true,
    resume: value.resume === true
  }
}
