import { useState } from 'react'
import { IconButton } from '../../../shared/ui/IconButton'
import { conversationTitle } from '../../chat/lib/conversationList'
import { friendNicknames } from '../../personalNotes/store/friendNicknameStore'
import { useConversationsStore } from '../../chat/store/conversationsStore'
import type { CreatedConversation } from '../api/groups'
import { GroupInfoSheet } from './GroupInfoSheet'
import { GroupPickerSheet } from './GroupPickerSheet'

interface OpenArgs {
  id: string
  title: string
  type: 'dm' | 'group'
}

/** "+" da lista de DMs: escolhe amigos e abre a DM ou o grupo criado. */
export function CreateGroupButton({ myId, onOpenConversation }: { myId: string | undefined; onOpenConversation: (args: OpenArgs) => void }) {
  const [open, setOpen] = useState(false)
  const openCreated = ({ id, type }: CreatedConversation): void => {
    const summary = useConversationsStore.getState().conversations.find((c) => c.id === id)
    onOpenConversation({ id, type, title: summary ? conversationTitle(summary, myId, friendNicknames()) : 'Conversa' })
  }
  return (
    <>
      <IconButton icon="add" label="Criar DM em grupo" onPress={() => setOpen(true)} />
      {open ? <GroupPickerSheet onClose={() => setOpen(false)} onCreated={openCreated} /> : null}
    </>
  )
}

interface GroupInfoButtonProps {
  conversationId: string
  /** Quem abre é a conversa: o nome do grupo no topo leva para o mesmo lugar. */
  open: boolean
  setOpen: (open: boolean) => void
  onLeft: () => void
  onOpenProfile?: (userId: string) => void
}

/** Botão do cabeçalho do grupo: abre ícone, nome, membros, adicionar e sair. */
export function GroupInfoButton({ conversationId, open, setOpen, onLeft, onOpenProfile }: GroupInfoButtonProps) {
  return (
    <>
      <IconButton icon="people" label="Detalhes do grupo" onPress={() => setOpen(true)} />
      {open ? <GroupInfoSheet conversationId={conversationId} onClose={() => setOpen(false)} onLeft={onLeft} onOpenProfile={onOpenProfile} /> : null}
    </>
  )
}
