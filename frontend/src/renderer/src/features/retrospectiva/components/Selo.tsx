import type { RankMetric, RetroStory } from '../api/retrospectiva'

const DID: Record<RankMetric, string> = {
  messages: 'que mais escreveram',
  voice: 'que mais ficaram em call',
  reactions: 'que mais reagiram'
}

/** "Entre os 3% que mais ficaram em call", só quando a pessoa tem essa posição. */
function Selo({ story, metric }: { story: RetroStory; metric: RankMetric }): React.JSX.Element | null {
  const rank = story.ranks.find((r) => r.metric === metric)
  if (!rank) return null
  return (
    <p className="rt-selo">
      Entre os <strong>{rank.percent}%</strong> {DID[metric]}
    </p>
  )
}

export default Selo
