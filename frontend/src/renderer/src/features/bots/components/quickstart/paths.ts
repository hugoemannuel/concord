import type { Bot, InstallTarget } from '../../api/bots'

/** Os três jeitos de fazer o bot funcionar. */
export type PathId = 'regras' | 'ia' | 'codigo'

export interface PathProps {
  bot: Bot
  /** O servidor escolhido no começo rápido. */
  target: InstallTarget | null
  /** Vai para outro caminho (ex.: da IA para as regras). */
  onPath: (path: PathId) => void
}
