import { Navigate, useParams } from 'react-router-dom'
import { matchPath } from '../lib/matches'

/** O link da DM do Salinha Bot (/salinhas/:id) abre a partida no hub. */
function MatchLinkRedirect(): React.JSX.Element {
  const { id = '' } = useParams()
  return <Navigate to={matchPath(id)} replace />
}

export default MatchLinkRedirect
