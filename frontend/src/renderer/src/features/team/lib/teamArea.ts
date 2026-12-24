import { ADMIN_PATH } from '../../admin/lib/adminRoute'
import { PANEL_PATH } from '../../observability/lib/panelRoute'

// Área do time: o botão do trilho (abaixo de Melhorias) e as telas que ela
// abre. Só o time tech vê; cada tela confere o acesso no servidor.

/** Tela de cards da área do time. */
export const TEAM_PATH = '/time'
/** Denúncias enviadas para a equipe da Salinha. */
export const TEAM_REPORTS_PATH = '/time/denuncias'
/** Fila da vitrine de plugins e denúncias de plugins. */
export const TEAM_PLUGINS_PATH = '/time/plugins'
/** Bots que pediram para entrar na vitrine. */
export const TEAM_BOTS_PATH = '/time/bots'

const TEAM_PATHS = [TEAM_PATH, ADMIN_PATH, PANEL_PATH]

/** O caminho é a área do time ou uma das telas dela (acende o botão no trilho). */
export function isTeamPath(path: string): boolean {
  return TEAM_PATHS.some((p) => path === p || path.startsWith(`${p}/`))
}
