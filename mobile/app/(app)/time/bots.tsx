import { BotReview } from '../../../src/features/bots/components/review/BotReview'
import { TeamPage } from '../../../src/features/team/components/TeamPage'

export default function TeamBotsRoute() {
  return (
    <TeamPage title="Bots da vitrine">
      <BotReview />
    </TeamPage>
  )
}
