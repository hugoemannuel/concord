import { useState } from 'react'
import type { ConversationOtherUser } from '../../chat/api/conversations'
import { useFriendLook } from '../../personalNotes/hooks/useFriendNames'
import { usePresenceStatus } from '../../chat/store/chatStore'
import Avatar from '../../../shared/ui/Avatar'
import Button from '../../../shared/ui/Button'
import { callAgain } from '../store/groupCallActions'
import type { GroupCall } from '../lib/groupCalls'

/** Uma pessoa que não entrou: chamar, ou o aviso de que já está tocando para ela. */
function GroupRingRow({
  person,
  ringing,
  onCall
}: {
  person: ConversationOtherUser
  ringing: boolean
  onCall: () => Promise<void>
}): React.JSX.Element {
  const [calling, setCalling] = useState(false)
  const status = usePresenceStatus(person.id)
  const look = useFriendLook(person.id, {
    name: person.display_name || person.username,
    avatarUrl: person.avatar_url,
    decorationUrl: person.avatar_decoration_url
  })
  const call = (): void => {
    setCalling(true)
    void onCall().finally(() => setCalling(false))
  }
  return (
    <li className="flex min-h-12 items-center gap-3 px-1">
      <Avatar
        userId={person.id}
        name={look.name}
        avatarUrl={look.avatarUrl}
        decorationUrl={look.decorationUrl}
        size={36}
        status={status}
      />
      <span className="min-w-0 flex-1 truncate text-ds-sm font-medium text-strong">{look.name}</span>
      {ringing ? (
        <span role="status" className="shrink-0 text-ds-sm text-muted">
          Chamando…
        </span>
      ) : (
        <Button
          size="sm"
          variant="secondary"
          loading={calling}
          onClick={call}
          aria-label={`Chamar ${look.name}`}
        >
          Chamar
        </Button>
      )}
    </li>
  )
}

/** Quem é do grupo e não está na chamada. */
function GroupRingList({
  people,
  call
}: {
  people: ConversationOtherUser[]
  call: GroupCall
}): React.JSX.Element {
  if (people.length === 0) {
    return <p className="text-ds-sm text-muted">Todo mundo do grupo já está na chamada.</p>
  }
  return (
    <ul className="flex flex-col gap-1">
      {people.map((p) => (
        <GroupRingRow
          key={p.id}
          person={p}
          ringing={call.ringing.includes(p.id)}
          onCall={() => callAgain(call.callId, [p.id])}
        />
      ))}
    </ul>
  )
}

export default GroupRingList
