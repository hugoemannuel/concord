import { MenuItem, MenuList } from '../../../shared/ui/MenuItem'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { showToast } from '../../../shared/store/toastStore'
import { markDmRead } from '../../notifications/lib/markRead'
import { GroupInfoSheet } from '../../groupDm/components/GroupInfoSheet'
import { hideConversation, type ConversationSummary } from '../api/conversations'
import { useConversationsStore } from '../store/conversationsStore'

/** Fecha a DM: sai da lista até chegar mensagem nova. */
async function closeDm(id: string): Promise<void> {
  try {
    await hideConversation(id)
    await useConversationsStore.getState().load()
  } catch {
    showToast('Não foi possível fechar a DM.', 'error')
  }
}

/** Segurar uma conversa da lista: a DM oferece marcar como lida e fechá-la; o grupo abre os detalhes (nome, foto, membros e sair). */
export function ConversationMenuSheet({ conversation, title, onClose }: { conversation: ConversationSummary; title: string; onClose: () => void }) {
  if (conversation.type === 'group') return <GroupInfoSheet conversationId={conversation.id} onClose={onClose} onLeft={onClose} />
  const and = (action: (id: string) => Promise<void>) => () => {
    onClose()
    void action(conversation.id)
  }
  return (
    <ModalSheet title={title} onClose={onClose}>
      <MenuList>
        <MenuItem icon="checkmark" label="Marcar como lida" disabled={conversation.unread_count === 0} onPress={and(markDmRead)} />
        <MenuItem icon="close-circle-outline" label="Fechar DM" onPress={and(closeDm)} />
      </MenuList>
    </ModalSheet>
  )
}
