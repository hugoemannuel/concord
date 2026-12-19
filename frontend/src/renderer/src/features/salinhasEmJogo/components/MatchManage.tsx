import { useState } from 'react'
import Button from '../../../shared/ui/Button'
import ConfirmModal from '../../friends/components/ConfirmModal'
import type { MatchView } from '../api/salinhas'
import type { MatchActions } from '../hooks/useMatchActions'
import { MANAGE_TEXT, manageKind } from '../lib/manage'

/** Sair da partida, desfazer o aceite ou cancelar, sempre com confirmação. */
function MatchManage({ match, me, actions }: { match: MatchView; me: string | null; actions: MatchActions }): React.JSX.Element | null {
  const [asking, setAsking] = useState(false)
  const kind = manageKind(match, me)
  if (!kind) return null
  const text = MANAGE_TEXT[kind]
  const run = { cancel: actions.cancel, undo: actions.undo, release: actions.release }[kind]
  return (
    <>
      <Button variant={kind === 'cancel' ? 'danger' : 'ghost'} loading={actions.busy === match.id} onClick={() => setAsking(true)}>
        {text.label}
      </Button>
      <ConfirmModal open={asking} title={text.title} confirmLabel={text.label} onClose={() => setAsking(false)} onConfirm={() => run(match)}>
        <p>{text.body}</p>
      </ConfirmModal>
    </>
  )
}

export default MatchManage
