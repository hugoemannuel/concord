import { useState } from 'react'
import { ConfirmSheet } from '../../../shared/ui/ConfirmSheet'
import { Button } from '../../../shared/ui/Button'
import type { MatchView } from '../api/salinhas'
import type { MatchActions } from '../hooks/useMatchActions'
import { MANAGE_TEXT, manageKind } from '../lib/manage'

/** Sair da partida, desfazer o aceite ou cancelar, sempre com confirmação. */
export function MatchManage({ match, me, actions }: { match: MatchView; me: string | null; actions: MatchActions }) {
  const [asking, setAsking] = useState(false)
  const kind = manageKind(match, me)
  if (!kind) return null
  const text = MANAGE_TEXT[kind]
  const run = { cancel: actions.cancel, undo: actions.undo, release: actions.release }[kind]
  return (
    <>
      <Button title={text.label} variant={kind === 'cancel' ? 'danger' : 'secondary'} loading={actions.busy === match.id} onPress={() => setAsking(true)} />
      {asking ? (
        <ConfirmSheet title={text.title} confirmLabel={text.label} onClose={() => setAsking(false)} onConfirm={() => run(match)}>
          {text.body}
        </ConfirmSheet>
      ) : null}
    </>
  )
}
