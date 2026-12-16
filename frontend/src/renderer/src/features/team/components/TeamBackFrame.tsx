import { useAvisosStore } from '../../announcements/store/avisosStore'
import BackFrame from '../../navigation/components/BackFrame'
import { TEAM_PATH } from '../lib/teamArea'

const BACK = { to: TEAM_PATH, label: 'Voltar para a área do time' }

/**
 * Moldura das telas da área do time. Quem não é do time não ganha o link (o
 * /admin responde "Página não encontrada." e nada ali pode citar a área).
 */
function TeamBackFrame({ children }: { children: React.ReactNode }): React.JSX.Element {
  const isTeam = useAvisosStore((s) => s.canManage)
  return <BackFrame back={isTeam ? BACK : null}>{children}</BackFrame>
}

export default TeamBackFrame
