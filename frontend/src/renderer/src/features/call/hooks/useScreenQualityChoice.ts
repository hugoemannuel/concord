import { useCallback, useState } from 'react'
import {
  loadScreenQuality,
  qualityFor,
  saveScreenQuality,
  type ScreenShareQuality
} from '../lib/screenShareQuality'
import { useScreenEngine } from './useScreenEngine'

/**
 * A qualidade da próxima live, no seletor. Quem não mexe nela fica com o padrão
 * do motor (que muda junto se a placa responder com o seletor aberto): só a
 * escolha feita de verdade é guardada.
 */
export function useScreenQualityChoice(): {
  quality: ScreenShareQuality
  choose: (quality: ScreenShareQuality) => void
  reset: () => void
  save: () => void
} {
  const profile = useScreenEngine()
  const [chosen, setChosen] = useState<ScreenShareQuality | null>(null)
  const reset = useCallback(() => setChosen(null), [])
  return {
    quality: chosen ? qualityFor(chosen, profile) : loadScreenQuality(profile),
    choose: setChosen,
    reset,
    save: () => {
      if (chosen) saveScreenQuality(qualityFor(chosen, profile))
    }
  }
}
