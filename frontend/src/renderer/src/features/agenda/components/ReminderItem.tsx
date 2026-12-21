import { CARD, MessageSummary, OriginLine } from '../../messageFavorites/components/FavoriteParts'
import { originLabel } from '../../messageFavorites/lib/favoriteTarget'
import { useFriendNicknames } from '../../personalNotes/hooks/useFriendNames'
import Button from '../../../shared/ui/Button'
import IconButton from '../../../shared/ui/IconButton'
import { LockIcon, TrashIcon } from '../../../shared/ui/icons'
import type { MessageReminder } from '../api/agenda'
import { whenLabel } from '../lib/quickTimes'

const GONE_TEXT = {
  deleted: { title: 'Mensagem apagada', detail: 'A mensagem deste lembrete não existe mais.' },
  no_access: { title: 'Mensagem indisponível', detail: 'Você não tem mais acesso a essa conversa.' }
}

function GoneMessage({ state }: { state: 'deleted' | 'no_access' }): React.JSX.Element {
  const { title, detail } = GONE_TEXT[state]
  return (
    <div className="flex min-w-0 items-start gap-2.5 p-1">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-fg/5 text-muted">
        <LockIcon size={16} />
      </span>
      <span className="min-w-0">
        <span className="block text-ds-sm font-medium text-normal">{title}</span>
        <span className="block text-ds-xs text-muted">{detail}</span>
      </span>
    </div>
  )
}

/** Um lembrete na lista: a mensagem (que abre no chat), o horário, mudar e apagar. */
export default function ReminderItem({
  reminder,
  now,
  onOpen,
  onMove,
  onRemove
}: {
  reminder: MessageReminder
  now: Date
  onOpen: () => void
  onMove: () => void
  onRemove: () => void
}): React.JSX.Element {
  const { message, state } = reminder
  const nicknames = useFriendNicknames()
  const when = reminder.fired_at
    ? `Avisou ${whenLabel(new Date(reminder.fired_at), now)}`
    : `Vai avisar ${whenLabel(new Date(reminder.remind_at), now)}`
  return (
    <div className={`${CARD} flex-col`}>
      {state !== 'ok' || !message ? (
        <GoneMessage state={state === 'ok' ? 'deleted' : state} />
      ) : (
        <button
          type="button"
          onClick={onOpen}
          title="Ir para a mensagem"
          className="focus-ring w-full min-w-0 cursor-pointer rounded-md p-1 text-left transition hover:bg-surface"
        >
          <OriginLine origin={originLabel(Boolean(message.channel_id), reminder.origin ?? {}, nicknames)} />
          <MessageSummary message={message} />
        </button>
      )}
      <div className="flex w-full flex-wrap items-center gap-2 border-t border-subtle px-1 pt-2">
        <span className={`min-w-0 flex-1 text-ds-xs ${reminder.fired_at ? 'text-warning' : 'text-muted'}`}>
          {when}
        </span>
        <Button variant="secondary" size="sm" onClick={onMove}>
          {reminder.fired_at ? 'Lembrar de novo' : 'Mudar horário'}
        </Button>
        <IconButton icon={TrashIcon} label="Apagar lembrete" variant="danger" onClick={onRemove} />
      </div>
    </div>
  )
}
