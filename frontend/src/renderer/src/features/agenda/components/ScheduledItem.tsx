import { CARD, OriginLine } from '../../messageFavorites/components/FavoriteParts'
import { originLabel } from '../../messageFavorites/lib/favoriteTarget'
import { useFriendNicknames } from '../../personalNotes/hooks/useFriendNames'
import { stripMarkdown } from '../../chat/lib/markdown/stripMarkdown'
import Button from '../../../shared/ui/Button'
import IconButton from '../../../shared/ui/IconButton'
import { CopyIcon, PencilIcon, TrashIcon } from '../../../shared/ui/icons'
import type { ScheduledMessage } from '../api/agenda'
import { failText } from '../lib/agendaText'
import { whenLabel } from '../lib/quickTimes'

export interface ScheduledItemActions {
  onSendNow: () => void
  onReschedule: () => void
  onEdit: () => void
  onCopy: () => void
  onRemove: () => void
}

/** Quando sai, "saindo agora" ou por que não saiu. */
function StatusLine({ item, now }: { item: ScheduledMessage; now: Date }): React.JSX.Element {
  if (item.status === 'failed') {
    return (
      <p className="text-ds-xs text-danger">
        <span className="font-semibold">Não foi enviada.</span> {failText(item.fail_reason)}
      </p>
    )
  }
  const text = item.status === 'sending' ? 'Saindo agora…' : `Vai sair ${whenLabel(new Date(item.send_at), now)}`
  return <p className="text-ds-xs text-muted">{text}</p>
}

/** Uma mensagem agendada: para onde vai, o texto, quando e o que dá para fazer. */
export default function ScheduledItem({
  item,
  now,
  busy,
  actions
}: {
  item: ScheduledMessage
  now: Date
  busy: boolean
  actions: ScheduledItemActions
}): React.JSX.Element {
  const nicknames = useFriendNicknames()
  const failed = item.status === 'failed'
  const locked = busy || item.status === 'sending'
  return (
    <div className={`${CARD} flex-col`}>
      <div className="w-full min-w-0 px-1 pt-1">
        {item.origin ? (
          <OriginLine origin={originLabel(Boolean(item.channel_id), item.origin, nicknames)} />
        ) : (
          <span className="text-ds-xs font-semibold text-muted">Conversa indisponível</span>
        )}
        {item.reply_to_id && <p className="mt-1 text-ds-xs text-faint">Em resposta a uma mensagem</p>}
        <p className="mb-1.5 mt-1 line-clamp-4 whitespace-pre-wrap break-words text-ds-sm text-normal">
          {stripMarkdown(item.content)}
        </p>
        <StatusLine item={item} now={now} />
      </div>
      <div className="flex w-full flex-wrap items-center gap-2 border-t border-subtle px-1 pt-2">
        <Button variant="secondary" size="sm" disabled={locked} onClick={actions.onReschedule}>
          {failed ? 'Reagendar' : 'Mudar horário'}
        </Button>
        <Button variant="ghost" size="sm" disabled={locked} onClick={actions.onSendNow}>
          Enviar agora
        </Button>
        <span className="ml-auto flex items-center">
          {failed && <IconButton icon={CopyIcon} label="Copiar texto" onClick={actions.onCopy} />}
          <IconButton icon={PencilIcon} label="Editar texto" disabled={locked} onClick={actions.onEdit} />
          <IconButton
            icon={TrashIcon}
            label="Apagar mensagem agendada"
            variant="danger"
            disabled={locked}
            onClick={actions.onRemove}
          />
        </span>
      </div>
    </div>
  )
}
