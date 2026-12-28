import { TeamHub } from '../../../src/features/team/components/TeamHub'
import { TeamPage } from '../../../src/features/team/components/TeamPage'

// Área do time: só o time tech (o servidor confere em cada pedido).
export default function TeamRoute() {
  return (
    <TeamPage title="Área do time">
      <TeamHub />
    </TeamPage>
  )
}
