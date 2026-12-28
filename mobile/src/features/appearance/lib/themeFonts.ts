// Fontes da interface de um tema próprio (adaptado do desktop, appearance/lib/themeFonts.ts): o nome no editor e a
// família do Android ou o arquivo embutido (os mesmos do estilo de nome). Puro.
import { NAME_FONT_FILES, nameFontFamily } from '../../profile/lib/name/nameFonts'
import type { FontId } from './themeInput'

export interface FontOption {
  id: FontId
  label: string
  /** Família que o Android já tem. */
  system?: 'serif' | 'monospace'
  /** Id da fonte embutida (profile/lib/name/nameFonts). */
  bundled?: string
}

/** Na ordem do editor. "Padrão" e "Do sistema" são a mesma letra aqui: o app usa a do aparelho. */
export const FONT_OPTIONS: readonly FontOption[] = [
  { id: 'outfit', label: 'Padrão' },
  { id: 'system', label: 'Do sistema' },
  { id: 'montserrat', label: 'Montserrat', bundled: 'modern' },
  { id: 'comfortaa', label: 'Comfortaa', bundled: 'soft' },
  { id: 'fredoka', label: 'Fredoka', bundled: 'rounded' },
  { id: 'oswald', label: 'Oswald', bundled: 'condensed' },
  { id: 'serif', label: 'Serifada', system: 'serif' },
  { id: 'bitter', label: 'Bitter', bundled: 'tempo' },
  { id: 'zilla', label: 'Zilla Slab', bundled: 'slab' },
  { id: 'mono', label: 'Monoespaçada', system: 'monospace' },
  { id: 'jetbrains', label: 'JetBrains Mono', bundled: 'mono' },
  { id: 'spacemono', label: 'Space Mono', bundled: 'space' }
]

export interface InterfaceFont {
  family: string
  /** O arquivo a carregar antes de usar; null = o Android já tem. */
  file: number | null
}

/** A fonte da interface; null = a do aparelho (o padrão, ou um id que esta versão não conhece). */
export function interfaceFont(id: string | undefined): InterfaceFont | null {
  const option = FONT_OPTIONS.find((f) => f.id === id)
  if (option?.system) return { family: option.system, file: null }
  return option?.bundled ? { family: nameFontFamily(option.bundled), file: NAME_FONT_FILES[option.bundled] } : null
}
