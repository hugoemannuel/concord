import {
  CalendarIcon,
  ChartIcon,
  ClockIcon,
  DiceIcon,
  GamepadIcon,
  MusicNoteIcon,
  PollIcon,
  PuzzleIcon,
  SoccerBallIcon,
  StarIcon,
  type IconProps
} from '../../../shared/ui/icons'
import type { PluginIconName } from '../api/plugins'

type PluginIcon = (p: IconProps) => React.JSX.Element

/** Cada ícone da ficha: o desenho e o nome para quem escolhe. */
export const PLUGIN_ICON_INFO: Record<PluginIconName, { icon: PluginIcon; label: string }> = {
  'quebra-cabeca': { icon: PuzzleIcon, label: 'Quebra-cabeça' },
  enquete: { icon: PollIcon, label: 'Enquete' },
  relogio: { icon: ClockIcon, label: 'Relógio' },
  dado: { icon: DiceIcon, label: 'Dado' },
  estrela: { icon: StarIcon, label: 'Estrela' },
  jogo: { icon: GamepadIcon, label: 'Jogo' },
  bola: { icon: SoccerBallIcon, label: 'Bola' },
  musica: { icon: MusicNoteIcon, label: 'Música' },
  calendario: { icon: CalendarIcon, label: 'Calendário' },
  grafico: { icon: ChartIcon, label: 'Gráfico' }
}

/** Ícone da ficha: só da lista fixa do app; qualquer outro valor cai no quebra-cabeça. */
export function pluginIcon(icon: PluginIconName | undefined): PluginIcon {
  return PLUGIN_ICON_INFO[icon ?? 'quebra-cabeca']?.icon ?? PuzzleIcon
}
