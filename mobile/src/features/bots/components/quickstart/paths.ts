import type { Bot, InstallTarget } from '../../api/bots'

/** Os três jeitos de fazer o bot funcionar. */
export type PathId = 'regras' | 'ia' | 'codigo'

export interface PathProps {
  bot: Bot
  /** O servidor escolhido no começo rápido. */
  target: InstallTarget | null
  /** O que a pessoa escreveu para a IA (não se perde ao trocar de caminho). */
  request: string
  onRequest: (text: string) => void
  /** Vai para outro caminho (ex.: da IA para os passos com código). */
  onPath: (path: PathId) => void
  /** Abre a tela das regras. */
  onRules: () => void
}
