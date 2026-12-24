import type { ComponentType } from 'react'
import { SparkleIcon, type IconProps } from '../../../shared/ui/icons'
import McpPluginCard from '../../mcp/components/McpPluginCard'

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
export const OFFICIAL_PLUGINS: OfficialPlugin[] = [
  {
    id: 'mcp',
    name: 'MCP da Salinha',
    description: 'Use a Salinha pelo Claude, ChatGPT, Cursor e outros.',
    icon: SparkleIcon,
    Content: McpPluginCard
  }
]
