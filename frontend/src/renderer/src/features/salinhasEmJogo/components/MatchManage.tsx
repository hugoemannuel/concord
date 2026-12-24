import { useState } from 'react'
import Button from '../../../shared/ui/Button'
import { TrashIcon } from '../../../shared/ui/icons'
import ConfirmModal from '../../friends/components/ConfirmModal'
import type { MatchView } from '../api/salinhas'
import type { MatchActions } from '../hooks/useMatchActions'
import { MANAGE_TEXT, manageKind, type ManageKind } from '../lib/manage'
import type { Viewer } from '../lib/matches'

/**
 * Cancelar em vermelho cheio; no post do canal (`quiet`), discreto ao lado de
 * "Ver os times". Desfazer e sair, sempre discretos.
 */
function buttonLook(kind: ManageKind, quiet: boolean): Parameters<typeof Button>[0] {
  if (kind !== 'cancel') return { variant: 'ghost' }
  return quiet ? { variant: 'ghost', icon: TrashIcon, className: 'text-danger!' } : { variant: 'danger' }
}

/** O botão de uma ação de desfazer, sempre com confirmação. */
export function ManageButton({
  kind,
  match,
  actions,
  quiet = false
}: {
  kind: ManageKind
  match: MatchView
  actions: MatchActions
  quiet?: boolean
}): React.JSX.Element {
  const [asking, setAsking] = useState(false)
  const text = MANAGE_TEXT[kind]
  const run = { cancel: actions.cancel, undo: actions.undo, release: actions.release }[kind]
  return (
    <>
      <Button {...buttonLook(kind, quiet)} loading={actions.busy === match.id} onClick={() => setAsking(true)}>
        {text.label}
      </Button>
      <ConfirmModal open={asking} title={text.title} confirmLabel={text.label} onClose={() => setAsking(false)} onConfirm={() => run(match)}>
        <p>{text.body}</p>
      </ConfirmModal>
    </>
  )
}

/** Sair da partida, desfazer o aceite ou cancelar, conforme quem vê. */
function MatchManage({ match, viewer, actions }: { match: MatchView; viewer: Viewer; actions: MatchActions }): React.JSX.Element | null {
  const kind = manageKind(match, viewer)
  return kind ? <ManageButton kind={kind} match={match} actions={actions} /> : null
}

export default MatchManage
