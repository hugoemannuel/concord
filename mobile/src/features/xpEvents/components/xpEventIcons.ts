import type { Ionicons } from '@expo/vector-icons'
import type { ComponentProps } from 'react'
import type { XpEventKind } from '../lib/xpEvents'

/** O ícone de cada tipo de evento de XP (faixa do ativo e do próximo). */
export const XP_EVENT_ICONS: Record<XpEventKind, ComponentProps<typeof Ionicons>['name']> = {
  weekend: 'flame',
  happy_hour: 'flash',
  madrugada: 'moon',
  feriado: 'flag',
  surpresa: 'dice',
  maratona: 'trophy'
}
