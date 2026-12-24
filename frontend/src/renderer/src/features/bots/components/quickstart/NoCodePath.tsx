import { Suspense } from 'react'
import Spinner from '../../../../shared/ui/Spinner'
import { RulesEditor } from '../../lib/rulesEditorSlot'
import type { PathProps } from './paths'

/** Sem código: o editor de regras (features/botRules). */
export default function NoCodePath({ bot, target }: PathProps): React.JSX.Element {
  return (
    <Suspense fallback={<Spinner />}>
      <RulesEditor botId={bot.id} serverId={target?.id ?? null} />
    </Suspense>
  )
}
