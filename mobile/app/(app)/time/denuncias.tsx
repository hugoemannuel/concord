import { SalinhaReportsQueue } from '../../../src/features/reports/components/SalinhaReportsQueue'
import { TeamPage } from '../../../src/features/team/components/TeamPage'

export default function TeamReportsRoute() {
  return (
    <TeamPage title="Denúncias">
      <SalinhaReportsQueue />
    </TeamPage>
  )
}
