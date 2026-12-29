import { callController } from '../../call/lib/callRuntime'
import { useCallNoticeStore } from '../../call/store/callNoticeStore'
import { useKnockStore } from '../../call/store/knockStore'
import type { GuestPass } from '../api/guestInvites'
import { GUEST_COPY } from './guestCopy'

/**
 * Entra na call do convite. Erro vira o aviso da chamada (CallNotice). Sala trancada: o "Pedir para entrar" é só
 * para membros (o servidor recusa o pedido do visitante), então aqui sai o aviso no lugar dele.
 */
export async function enterGuestCall(pass: Pick<GuestPass, 'server_id' | 'channel_id' | 'channel_name'>): Promise<void> {
  await callController.joinChannel({ id: pass.channel_id, name: pass.channel_name, serverId: pass.server_id })
  const knock = useKnockStore.getState()
  if (knock.mine?.target.channelId !== pass.channel_id) return
  knock.clearMine()
  useCallNoticeStore.getState().show(GUEST_COPY.locked)
}
