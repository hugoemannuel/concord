import { useState } from 'react'
import { ConfirmSheet } from '../../../shared/ui/ConfirmSheet'
import { Button } from '../../../shared/ui/Button'
import type { MatchView } from '../api/salinhas'
import type { MatchActions } from '../hooks/useMatchActions'
import { MANAGE_TEXT, manageKind, type ManageKind } from '../lib/manage'
import type { Viewer } from '../lib/matches'

/** O botão de uma ação de desfazer, sempre com confirmação. */
export function ManageButton({ kind, match, actions }: { kind: ManageKind; match: MatchView; actions: MatchActions }) {
  const [asking, setAsking] = useState(false)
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

/** Sair do time, desfazer o aceite ou remover a partida, conforme quem vê. */
export function MatchManage({ match, viewer, actions }: { match: MatchView; viewer: Viewer; actions: MatchActions }) {
  const kind = manageKind(match, viewer)
  return kind ? <ManageButton kind={kind} match={match} actions={actions} /> : null
}
