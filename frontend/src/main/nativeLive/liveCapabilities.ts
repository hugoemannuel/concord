import type { Readable } from 'stream'
import {
  NATIVE_LIVE_UNAVAILABLE,
  parseNativeLiveEvent,
  type NativeLiveAvailability,
  type NativeLiveEncoder,
  type NativeLiveMissing
} from '../../shared/nativeLive'
import { LineBuffer } from './liveProcess'

// O que esta máquina faz pelo motor nativo. No Windows quem sabe é o próprio
// helper: `concord-live.exe capacidades` escreve uma linha e sai.

/** Windows 10 2004: antes disso não há a captura (WGC) nem o som por processo que o helper usa. */
const MIN_WINDOWS_BUILD = 19041
/** Windows 11: antes dele o Windows desenha a borda amarela em toda captura do helper. */
const BORDERLESS_BUILD = 20348

/** "10.0.22631" → dá para usar o motor nativo? `hidesBorder`: a pessoa pediu sem borda amarela. */
export function windowsSupported(release: string, hidesBorder = false): boolean {
  const [major, , build] = release.split('.').map(Number)
  return major >= 10 && build >= (hidesBorder ? BORDERLESS_BUILD : MIN_WINDOWS_BUILD)
}

/** O que usamos do processo da pergunta (o teste passa um falso). */
export interface ProbeChild {
  stdout: Readable | null
  on(event: 'close' | 'error', listener: () => void): unknown
  kill(): boolean
}

/** Driver de vídeo dormindo leva alguns segundos para abrir o codificador. */
export const PROBE_TIMEOUT_MS = 10_000

/** O que a placa codifica; null = não dá mesmo; `late` = não respondeu (agora). */
export type ProbeAnswer = NativeLiveEncoder[] | null | 'late'

/** Pergunta ao helper. */
export function probeEncoders(spawnProbe: () => ProbeChild): Promise<ProbeAnswer> {
  return new Promise((resolve) => {
    let child: ProbeChild
    try {
      child = spawnProbe()
    } catch {
      resolve(null)
      return
    }
    const finish = (encoders: ProbeAnswer): void => {
      clearTimeout(timer)
      resolve(encoders)
    }
    const timer = setTimeout(() => {
      child.kill()
      finish('late')
    }, PROBE_TIMEOUT_MS)
    const lines = new LineBuffer()
    child.stdout?.setEncoding('utf8')
    child.stdout?.on('data', (chunk: string) => {
      for (const line of lines.push(chunk)) {
        const event = parseNativeLiveEvent(line)
        if (event?.event === 'capabilities') finish(event.supported ? event.encoders : null)
      }
    })
    // Saiu sem dizer nada (no `exit` a resposta ainda pode estar no pipe).
    child.on('close', () => finish('late'))
    child.on('error', () => finish(null))
  })
}

export interface AvailabilityDeps {
  platform: NodeJS.Platform
  release: string
  /** "Ocultar borda amarela ao transmitir" vale nesta sessão do app (Windows). */
  hidesBorder: boolean
  helperExists: () => boolean
  /** Linux: só placas NVIDIA na máquina. */
  nvidiaOnly: () => boolean
  /** Windows: o que o helper codifica aqui. */
  encoders: () => Promise<ProbeAnswer>
}

/** O motivo vai para a telemetria: sem ele, uma live pelo Chromium parece escolha da pessoa. */
const missing = (why: NativeLiveMissing): NativeLiveAvailability => ({
  ...NATIVE_LIVE_UNAVAILABLE,
  why
})

async function windowsAvailability(d: AvailabilityDeps): Promise<NativeLiveAvailability> {
  if (!d.helperExists()) return missing('sem helper')
  if (!windowsSupported(d.release)) return missing('windows antigo')
  if (!windowsSupported(d.release, d.hidesBorder)) return missing('borda amarela')
  const encoders = await d.encoders()
  if (encoders === 'late') return { ...missing('helper não respondeu'), late: true }
  if (!encoders?.length) return missing('helper não respondeu')
  return { available: true, auto: true, picker: true, encoders }
}

export async function nativeLiveAvailability(d: AvailabilityDeps): Promise<NativeLiveAvailability> {
  if (d.platform === 'win32') return windowsAvailability(d)
  if (d.platform !== 'linux' || !d.helperExists()) return NATIVE_LIVE_UNAVAILABLE
  return { available: true, auto: d.nvidiaOnly(), picker: false, encoders: [] }
}

/**
 * Perguntar abre o codificador da placa, e a resposta não muda com o app aberto: vale a
 * primeira. Menos a que não veio a tempo, que a próxima pergunta tenta de novo.
 */
export function rememberAnswer(
  read: () => Promise<NativeLiveAvailability>
): () => Promise<NativeLiveAvailability> {
  let answer: Promise<NativeLiveAvailability> | null = null
  return () =>
    (answer ??= read().then((availability) => {
      if (availability.late) answer = null
      return availability
    }))
}
