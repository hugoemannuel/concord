import { useEffect, useState } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { useNameVoteEvents } from '../hooks/useNameVoteEvents'
import { useNameVoteLinkClicks } from '../hooks/useNameVoteLinkClicks'
import { gateOpen } from '../lib/gate'
import { dismissKey } from '../lib/nameVote'
import { useNameVoteStore } from '../store/nameVoteStore'
import NameVoteModal from './NameVoteModal'

const seen = (endsAt: string): boolean => localStorage.getItem(dismissKey(endsAt)) !== null

/**
 * Carrega a votação do nome depois do login e abre o modal uma vez por
 * votação (o ReleaseGate o mostra só quando não tem nada dele na tela).
 */
function NameVoteGate(): React.JSX.Element | null {
  const logged = useAuthStore((s) => Boolean(s.accessToken))
  const view = useNameVoteStore((s) => s.view)
  const forced = useNameVoteStore((s) => s.open)
  const [dismissed, setDismissed] = useState(false)
  useNameVoteEvents(logged)
  useNameVoteLinkClicks(logged)

  useEffect(() => {
    if (logged) void useNameVoteStore.getState().load()
    else useNameVoteStore.getState().reset()
  }, [logged])

  if (!view || !gateOpen({ logged, view, dismissed: dismissed || seen(view.ends_at), forced })) return null
  const close = (): void => {
    localStorage.setItem(dismissKey(view.ends_at), new Date().toISOString())
    setDismissed(true)
    useNameVoteStore.getState().hide()
  }
  return <NameVoteModal view={view} onClose={close} />
}

export default NameVoteGate
