import { useState } from 'react'
import Modal from '../../../shared/ui/Modal'
import type { NameVoteView } from '../api/nameVote'
import { useNameVoteStore } from '../store/nameVoteStore'
import { NAME_VOTE_TITLE_ID, NameVoteContent } from './NameVoteContent'

/** O modal da votação, ligado ao store; o rascunho do nome fica aqui. */
function NameVoteModal({ view, onClose }: { view: NameVoteView; onClose(): void }): React.JSX.Element {
  const store = useNameVoteStore()
  const [draft, setDraft] = useState('')
  return (
    <Modal open labelledBy={NAME_VOTE_TITLE_ID} onClose={onClose}>
      <NameVoteContent
        view={view}
        sort={store.sort}
        message={store.message}
        busy={store.busy}
        draft={draft}
        onDraft={setDraft}
        onSuggest={() => void store.suggest(draft).then((ok) => ok && setDraft(''))}
        onVote={(id) => void store.vote(id)}
        onUnvote={() => void store.unvote()}
        onRemove={(id) => void store.remove(id)}
        onSort={store.setSort}
        onClose={onClose}
      />
    </Modal>
  )
}

export default NameVoteModal
