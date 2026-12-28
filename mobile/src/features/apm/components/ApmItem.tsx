import type { ComponentType } from 'react'
import type { ApmItemView } from '../lib/apmUrl'
import type { ApmDetailProps } from '../lib/viewProps'
import { QueryDetail } from './queries/QueryDetail'
import { RouteDetail } from './routes/RouteDetail'
import { ScreenDetail } from './screens/ScreenDetail'

const DETAILS: Record<ApmItemView, { title: string; Component: ComponentType<ApmDetailProps> }> = {
  rotas: { title: 'Rota', Component: RouteDetail },
  consultas: { title: 'Consulta', Component: QueryDetail },
  telas: { title: 'Tela', Component: ScreenDetail }
}

/** O que está aberto, pelo endereço da tela; visão desconhecida cai nas rotas. */
export const apmDetail = (view: string) => DETAILS[view as ApmItemView] ?? DETAILS.rotas
