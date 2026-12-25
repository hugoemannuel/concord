import { screenEngine, type ScreenEngine } from '../lib/nativeLiveChoice'
import { CHROMIUM_PROFILE } from '../lib/screenProfile'
import { useNativeLiveStore } from '../store/nativeLiveStore'
import { useScreenCodecStore } from '../store/screenCodecStore'

/**
 * O que o motor da live oferece: o da que está no ar (`onAir`) ou o da próxima.
 * Só lê: quem pergunta ao helper é a entrada na chamada (abrir a placa de vídeo
 * junto com o app atrasaria a abertura).
 */
export function useScreenEngine(onAir = false): ScreenEngine {
  const availability = useNativeLiveStore((s) => s.availability)
  const pref = useNativeLiveStore((s) => s.pref)
  const failed = useNativeLiveStore((s) => s.failed)
  const live = useNativeLiveStore((s) => s.live)
  const codec = useScreenCodecStore((s) => s.preference)
  const profile = onAir ? (live ?? CHROMIUM_PROFILE) : null
  return screenEngine({ availability, pref, failed }, codec, profile)
}
