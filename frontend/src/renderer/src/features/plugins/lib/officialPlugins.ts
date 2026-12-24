import type { ComponentType } from 'react'
import type { IconProps } from '../../../shared/ui/icons'

/**
 * Plugin feito pela Salinha e embutido no app: um componente nosso, sem iframe,
 * sem ficha no servidor e sem revisão. Aparece em Configurações → Plugins.
 */
export interface OfficialPlugin {
  id: string
  name: string
  description: string
  icon: ComponentType<IconProps>
  /** O conteúdo do cartão quando a pessoa abre. */
  Content: ComponentType
}

/** Plugin oficial novo = uma linha aqui. */
export const OFFICIAL_PLUGINS: OfficialPlugin[] = []
