import { screenEngine } from '../lib/nativeLiveChoice'
import { CHROMIUM_PROFILE, type ScreenProfile } from '../lib/screenProfile'
import { useNativeLiveStore } from '../store/nativeLiveStore'

/**
 * O que o motor da live oferece: o da que está no ar (`onAir`) ou o da próxima.
 * Só lê: quem pergunta ao helper é a entrada na chamada (abrir a placa de vídeo
 * junto com o app atrasaria a abertura).
 */
export function useScreenEngine(onAir = false): ScreenProfile {
  const availability = useNativeLiveStore((s) => s.availability)
  const failed = useNativeLiveStore((s) => s.failed)
  const live = useNativeLiveStore((s) => s.live)
  return screenEngine({ availability, failed }, onAir ? (live ?? CHROMIUM_PROFILE) : null)
}
