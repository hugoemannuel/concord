import { Suspense } from 'react'
import Spinner from '../../../../shared/ui/Spinner'
import { RulesEditor } from '../../lib/rulesEditorSlot'
import type { PathProps } from './paths'

/** Sem código: o editor de regras entra aqui (lib/rulesEditorSlot). */
export default function NoCodePath({ bot, target }: PathProps): React.JSX.Element {
  if (!RulesEditor) {
    return (
      <p className="rounded-lg border border-subtle px-4 py-6 text-center text-ds-sm text-muted">
        O editor de regras ainda não chegou nesta versão. Enquanto isso, crie com IA ou com código.
      </p>
    )
  }
  return (
    <Suspense fallback={<Spinner />}>
      <RulesEditor botId={bot.id} serverId={target?.id ?? null} />
    </Suspense>
  )
}
