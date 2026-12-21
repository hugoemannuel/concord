import { useEffect, useState } from 'react'
import Avatar from '../../../shared/ui/Avatar'
import Button from '../../../shared/ui/Button'
import Modal from '../../../shared/ui/Modal'
import { MemberListSkeleton } from '../../../shared/ui/skeleton/layouts'
import { useUserLook } from '../../profile/store/profileStore'
import { profileCardHandler } from '../../profile/store/profileCardStore'
import { useServerStore } from '../../servers/store/serverStore'
import { serverDisplayName } from '../../servers/lib/serverNames'
import { listTopicMembers, type Topic } from '../api/topics'

function MemberRow({ userId }: { userId: string }): React.JSX.Element {
  const member = useServerStore((s) => s.currentMembers.find((m) => m.user_id === userId))
  const name = serverDisplayName({ nickname: member?.nickname }, member, 'Usuário')
  const look = useUserLook(userId, { name, avatarUrl: member?.avatar_url })
  return (
    <button
      type="button"
      onClick={profileCardHandler(userId, name, member?.username, 'left')}
      className="focus-ring flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-md px-2 text-left hover:bg-fg/6"
    >
      <Avatar userId={userId} name={name} avatarUrl={look.avatarUrl} size={32} />
      <span className="min-w-0 truncate text-ds-md text-normal">{name}</span>
    </button>
  )
}

/** Quem participa do tópico (os primeiros 100). */
function TopicMembersModal({ topic, onClose }: { topic: Topic; onClose: () => void }): React.JSX.Element {
  const [ids, setIds] = useState<string[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let left = false
    listTopicMembers(topic.id)
      .then((res) => !left && setIds(res.user_ids))
      .catch(() => !left && setFailed(true))
    return () => {
      left = true
    }
  }, [topic.id, attempt])

  const retry = (): void => {
    setFailed(false)
    setAttempt((n) => n + 1)
  }

  return (
    <Modal open title={`Participantes de ${topic.name}`} onClose={onClose}>
      {failed && (
        <div role="alert" className="flex flex-col items-center gap-3 py-6 text-center">
          <p className="text-ds-sm text-secondary">Não foi possível carregar os participantes.</p>
          <Button size="sm" variant="secondary" onClick={retry}>
            Tentar de novo
          </Button>
        </div>
      )}
      {!failed && !ids && <MemberListSkeleton />}
      {ids && ids.length === 0 && (
        <p className="py-6 text-center text-ds-sm text-muted">Ninguém segue este tópico ainda.</p>
      )}
      <ul className="flex flex-col">
        {ids?.map((id) => (
          <li key={id}>
            <MemberRow userId={id} />
          </li>
        ))}
      </ul>
    </Modal>
  )
}

export default TopicMembersModal
