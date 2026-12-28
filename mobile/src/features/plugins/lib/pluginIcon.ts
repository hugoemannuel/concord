// Cópia adaptada do desktop (frontend/src/renderer/src/features/plugins/lib/pluginIcon.ts): os ícones são do Ionicons.
import type { MenuIcon } from '../../../shared/ui/MenuItem'
import type { PluginIconName } from '../api/plugins'

const ICONS: Record<PluginIconName, MenuIcon> = {
  'quebra-cabeca': 'extension-puzzle',
  enquete: 'stats-chart',
  relogio: 'time',
  dado: 'dice',
  estrela: 'star',
  jogo: 'game-controller',
  bola: 'football',
  musica: 'musical-notes',
  calendario: 'calendar',
  grafico: 'bar-chart'
}

/** Ícone da ficha: só da lista fixa do app; qualquer outro valor cai no quebra-cabeça. */
export const pluginIcon = (icon: PluginIconName | undefined): MenuIcon => ICONS[icon ?? 'quebra-cabeca'] ?? 'extension-puzzle'
