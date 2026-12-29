import { useEffect, useMemo } from 'react'
import { API_BASE_URL } from '../../../shared/lib/config'
import { schemeOf, type Scheme } from '../../appearance/lib/palette'
import { activeTheme } from '../../appearance/lib/themeBackdrop'
import { customThemesCss } from '../../appearance/lib/themeCss'
import { imageOrigin } from '../../appearance/lib/themeImage'
import { writeStyleSheet } from '../../appearance/lib/themeStyleSheet'
import { useCustomThemesStore } from '../../appearance/store/customThemesStore'
import { useThemeStore } from '../../settings/store/themeStore'
import type { ServerTheme } from '../api/serverProfile'
import { withOwnShape } from '../lib/ownShape'
import { serverThemeInput } from '../lib/serverThemeInput'

const PREVIEW_STYLE = 'salinha-server-theme-preview'
const PREVIEW_KEY = 'custom-server-preview'
const IMAGE_ORIGIN = imageOrigin(API_BASE_URL)

export interface LookPreviewTheme {
  /** O data-theme da miniatura. */
  themeKey: string
  /** Só nos temas gerados: claro ou escuro (os prontos do app já dizem no CSS). */
  scheme: Scheme | undefined
  /** Desfoque da imagem em px, na escala da janela inteira. */
  blur: number
}

/**
 * O rascunho do fundo só na miniatura: o CSS dele vale no data-theme dela e não
 * mexe na tela em volta. Sem fundo escolhido, a miniatura mostra o tema da pessoa.
 */
export function useLookPreview(theme: ServerTheme): LookPreviewTheme {
  const applied = useThemeStore((s) => s.theme)
  const themes = useCustomThemesStore((s) => s.themes)
  const own = activeTheme(null, applied, themes)
  const input = useMemo(() => {
    const raw = serverThemeInput(theme)
    return raw ? withOwnShape(raw, own) : null
  }, [theme, own])

  useEffect(() => {
    writeStyleSheet(PREVIEW_STYLE, input ? customThemesCss([{ key: PREVIEW_KEY, input }], IMAGE_ORIGIN) : '')
  }, [input])
  useEffect(() => () => writeStyleSheet(PREVIEW_STYLE, ''), [])

  const shown = input ?? own
  return {
    themeKey: input ? PREVIEW_KEY : applied,
    scheme: shown ? schemeOf(shown.background) : undefined,
    blur: shown?.image ? shown.imageBlur : 0
  }
}
