import { lazy } from 'react'

/** O que o editor de regras (bot sem código) recebe do começo rápido. */
export interface RulesEditorProps {
  botId: string
  /** O servidor escolhido no começo rápido (canais e cargos); null = nenhum ainda. */
  serverId: string | null
}

/** O editor de regras, baixado só quando alguém abre o caminho "Sem código". */
export const RulesEditor = lazy(() => import('../../botRules/components/RulesEditor'))
