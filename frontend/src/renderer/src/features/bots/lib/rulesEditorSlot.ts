import type { ComponentType } from 'react'

/** O que o editor de regras (bot sem código) recebe do começo rápido. */
export interface RulesEditorProps {
  botId: string
  /** O servidor escolhido no começo rápido (canais e cargos); null = nenhum ainda. */
  serverId: string | null
}

/**
 * Encaixe do editor de regras (tarefa semcodigo): troque por
 * `lazy(() => import('../../botRules/components/RulesEditor'))` ou pelo componente.
 * Enquanto é null, o caminho "Sem código" avisa que ele ainda não chegou.
 */
export const RulesEditor: ComponentType<RulesEditorProps> | null = null
