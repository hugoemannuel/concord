import { useEffect } from 'react'
import { markAnnouncementSeen } from '../../announcements/lib/seenAnnouncements'
import { useNameVoteSync } from '../hooks/useNameVoteSync'
import { nameVoteSeenId } from '../lib/nameVote'
import { useNameVoteStore } from '../store/nameVoteStore'
import { NameVoteSheet } from './NameVoteSheet'

/** A votação do nome em dia e a janela dela, aberta de qualquer tela. Montado no layout logado. */
export function NameVoteHost() {
  useNameVoteSync()
  const view = useNameVoteStore((s) => s.view)
  const open = useNameVoteStore((s) => s.open)
  if (!view || !open) return null
  const close = (): void => {
    void markAnnouncementSeen(nameVoteSeenId(view.ends_at))
    useNameVoteStore.getState().hide()
  }
  return <NameVoteSheet view={view} onClose={close} />
}

/** Abre a janela sozinha uma vez por votação aberta. Montado quando nenhum outro anúncio espera a vez. */
export function NameVoteFirstTime({ seen }: { seen: string[] }) {
  const pending = useNameVoteStore(({ view, dismissed }) => view !== null && !view.closed && dismissed !== view.ends_at && !seen.includes(nameVoteSeenId(view.ends_at)))
  useEffect(() => {
    if (pending) useNameVoteStore.getState().show()
  }, [pending])
  return null
}
