// Cópia do desktop (frontend/src/renderer/src/features/appearance/lib/imagePosition.ts): mantenha os dois iguais.
// Onde a imagem de fundo se apoia quando não cabe inteira na janela. Os ids são os
// do backend (internal/serverprofile/theme_custom.go); o CSS sai só daqui. Puro.

export interface ImagePositionOption {
  /** '' = no centro. */
  id: string
  label: string
  css: string
  /** Para onde a seta aponta, em graus (0 = para cima); sem seta no centro. */
  arrow?: number
}

/** Na ordem da grade de três por três. */
export const IMAGE_POSITIONS: ImagePositionOption[] = [
  { id: 'top-left', label: 'No alto, à esquerda', css: 'left top', arrow: 315 },
  { id: 'top', label: 'No alto', css: 'center top', arrow: 0 },
  { id: 'top-right', label: 'No alto, à direita', css: 'right top', arrow: 45 },
  { id: 'left', label: 'À esquerda', css: 'left center', arrow: 270 },
  { id: '', label: 'No centro', css: 'center' },
  { id: 'right', label: 'À direita', css: 'right center', arrow: 90 },
  { id: 'bottom-left', label: 'Embaixo, à esquerda', css: 'left bottom', arrow: 225 },
  { id: 'bottom', label: 'Embaixo', css: 'center bottom', arrow: 180 },
  { id: 'bottom-right', label: 'Embaixo, à direita', css: 'right bottom', arrow: 135 }
]

/** O background-position; id que este app não conhece = centro. */
export function imagePositionCss(id: string | undefined): string {
  return IMAGE_POSITIONS.find((p) => p.id === id)?.css ?? 'center'
}
