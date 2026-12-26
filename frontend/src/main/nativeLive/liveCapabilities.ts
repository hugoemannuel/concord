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

/** "10.0.22631" → dá para usar o motor nativo? */
export function windowsSupported(release: string): boolean {
  const [major, , build] = release.split('.').map(Number)
  return major >= 10 && build >= MIN_WINDOWS_BUILD
}

/** O que usamos do processo da pergunta (o teste passa um falso). */
export interface ProbeChild {
  stdout: Readable | null
  on(event: 'close' | 'error', listener: () => void): unknown
  kill(): boolean
}

/** Driver de vídeo dormindo leva alguns segundos para abrir o codificador. */
export const PROBE_TIMEOUT_MS = 10_000

/** O que a placa codifica; null = não dá mesmo; `late` = não abriu ou não respondeu (agora). */
export type ProbeAnswer = NativeLiveEncoder[] | null | 'late'

/** Pergunta ao helper. */
export function probeEncoders(spawnProbe: () => ProbeChild): Promise<ProbeAnswer> {
  return new Promise((resolve) => {
    let child: ProbeChild
    try {
      child = spawnProbe()
    } catch {
      resolve('late')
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
    // Não abriu: um antivírus olhando o arquivo passa, e vale perguntar de novo.
    child.on('error', () => finish('late'))
  })
}

export interface AvailabilityDeps {
  platform: NodeJS.Platform
  release: string
  helperExists: () => boolean
  /** Linux: só placas NVIDIA na máquina. */
  nvidiaOnly: () => boolean
  /** Windows: o que o helper codifica aqui. */
  encoders: () => Promise<ProbeAnswer>
}

/** O motivo vai para a telemetria: sem ele, não dá para saber por que a live foi pelo Chromium. */
const missing = (why: NativeLiveMissing): NativeLiveAvailability => ({
  ...NATIVE_LIVE_UNAVAILABLE,
  why
})

async function windowsAvailability(d: AvailabilityDeps): Promise<NativeLiveAvailability> {
  if (!d.helperExists()) return missing('sem helper')
  if (!windowsSupported(d.release)) return missing('windows antigo')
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
