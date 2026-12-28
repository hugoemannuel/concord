import { PluginReview } from '../../../src/features/plugins/components/review/PluginReview'
import { TeamPage } from '../../../src/features/team/components/TeamPage'

export default function TeamPluginsRoute() {
  return (
    <TeamPage title="Plugins">
      <PluginReview />
    </TeamPage>
  )
}
