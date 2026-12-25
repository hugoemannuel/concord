import type { Readable } from 'stream'
import {
  NATIVE_LIVE_UNAVAILABLE,
  parseNativeLiveEvent,
  type NativeLiveAvailability,
  type NativeLiveEncoder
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
  on(event: 'exit' | 'error', listener: () => void): unknown
  kill(): boolean
}

/** Driver de vídeo dormindo leva alguns segundos para abrir o codificador. */
export const PROBE_TIMEOUT_MS = 10_000

/** Pergunta ao helper; null = não respondeu a tempo ou respondeu que não dá. */
export function probeEncoders(spawnProbe: () => ProbeChild): Promise<NativeLiveEncoder[] | null> {
  return new Promise((resolve) => {
    let child: ProbeChild
    try {
      child = spawnProbe()
    } catch {
      resolve(null)
      return
    }
    const finish = (encoders: NativeLiveEncoder[] | null): void => {
      clearTimeout(timer)
      resolve(encoders)
    }
    const timer = setTimeout(() => {
      child.kill()
      finish(null)
    }, PROBE_TIMEOUT_MS)
    const lines = new LineBuffer()
    child.stdout?.setEncoding('utf8')
    child.stdout?.on('data', (chunk: string) => {
      for (const line of lines.push(chunk)) {
        const event = parseNativeLiveEvent(line)
        if (event?.event === 'capabilities') finish(event.supported ? event.encoders : null)
      }
    })
    // Saiu sem dizer nada (o que já foi dito resolveu antes).
    child.on('exit', () => setTimeout(() => finish(null), 0))
    child.on('error', () => finish(null))
  })
}

export interface AvailabilityDeps {
  platform: NodeJS.Platform
  release: string
  helperExists: () => boolean
  /** Linux: só placas NVIDIA na máquina. */
  nvidiaOnly: () => boolean
  /** Windows: o que o helper codifica aqui. */
  encoders: () => Promise<NativeLiveEncoder[] | null>
}

async function windowsAvailability(d: AvailabilityDeps): Promise<NativeLiveAvailability> {
  if (!windowsSupported(d.release)) return NATIVE_LIVE_UNAVAILABLE
  const encoders = await d.encoders()
  if (!encoders?.length) return NATIVE_LIVE_UNAVAILABLE
  const auto = encoders.some((encoder) => encoder.hardware)
  return { available: true, auto, picker: true, encoders }
}

export async function nativeLiveAvailability(d: AvailabilityDeps): Promise<NativeLiveAvailability> {
  if (!d.helperExists()) return NATIVE_LIVE_UNAVAILABLE
  if (d.platform === 'win32') return windowsAvailability(d)
  if (d.platform !== 'linux') return NATIVE_LIVE_UNAVAILABLE
  return { available: true, auto: d.nvidiaOnly(), picker: false, encoders: [] }
}
