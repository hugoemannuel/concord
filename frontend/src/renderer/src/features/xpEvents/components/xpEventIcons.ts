import type { ComponentType } from 'react'
import {
  BoltIcon,
  BuntingIcon,
  DiceIcon,
  FlameIcon,
  MoonIcon,
  TrophyIcon,
  type IconProps
} from '../../../shared/ui/icons'
import type { XpEventKind } from '../lib/xpEvents'

/** O ícone de cada tipo de evento de XP (faixa do ativo e do próximo). */
export const XP_EVENT_ICONS: Record<XpEventKind, ComponentType<IconProps>> = {
  weekend: FlameIcon,
  happy_hour: BoltIcon,
  madrugada: MoonIcon,
  feriado: BuntingIcon,
  surpresa: DiceIcon,
  maratona: TrophyIcon
}
