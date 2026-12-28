import { useEffect } from 'react'
import { nameFontFamily } from '../lib/name/nameFonts'
import { useNameFontStore } from '../store/nameFontStore'

/** A família da fonte escolhida, já carregada; undefined = a letra do app (padrão ou ainda carregando). */
export function useNameFont(id: string): string | undefined {
  const ready = useNameFontStore((s) => s.ready[id])
  const need = useNameFontStore((s) => s.need)
  useEffect(() => need(id), [id, need])
  return ready ? nameFontFamily(id) : undefined
}
