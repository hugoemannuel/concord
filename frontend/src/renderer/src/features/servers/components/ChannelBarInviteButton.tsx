import { useState } from 'react'
import Button from '../../../shared/ui/Button'
import { UserPlusIcon } from '../../../shared/ui/icons'
import InviteFriendsModal from '../../call/components/InviteFriendsModal'
import { INVITE_COPY } from '../../call/lib/callInviteCopy'
import type { ChannelBarInvite } from '../lib/channelBarInvite'

const CALL_BUTTON_CLASS =
  'flex items-center gap-1.5 whitespace-nowrap px-3 py-1.5 text-ds-sm font-medium @max-[379px]:size-10 @max-[379px]:justify-center @max-[379px]:px-0'

const SERVER_BUTTON_CLASS =
  'flex items-center gap-1.5 px-3 py-1.5 text-ds-sm font-medium max-sm:hidden max-md:size-10 max-md:justify-center max-md:px-0'

/** Botão "Convidar para a call" na barra principal, remontado por `key={callId}`. */
function CallBarInviteButton({ callId }: { callId: string }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button
        type="button"
        variant="secondary"
        title={INVITE_COPY.buttonLabel}
        aria-haspopup="dialog"
        className={CALL_BUTTON_CLASS}
        onClick={() => setOpen(true)}
      >
        <UserPlusIcon size={16} />
        <span className="@max-[379px]:sr-only">{INVITE_COPY.buttonLabel}</span>
      </Button>
      <InviteFriendsModal open={open} callId={callId} onClose={() => setOpen(false)} />
    </>
  )
}

/** Ação de convite da barra principal: convida para a call ativa ou para o servidor. */
function ChannelBarInviteButton({
  invite,
  onInviteServer
}: {
  invite: ChannelBarInvite
  onInviteServer: () => void
}): React.JSX.Element | null {
  if (invite.kind === 'none') return null
  if (invite.kind === 'call') return <CallBarInviteButton key={invite.callId} callId={invite.callId} />
  return (
    <Button
      type="button"
      variant="secondary"
      title="Convidar"
      // No celular estreito o nome do canal precisa do espaço; convidar está no menu do servidor.
      className={SERVER_BUTTON_CLASS}
      onClick={onInviteServer}
    >
      <UserPlusIcon size={16} />
      <span className="max-md:sr-only">Convidar</span>
    </Button>
  )
}

export default ChannelBarInviteButton
