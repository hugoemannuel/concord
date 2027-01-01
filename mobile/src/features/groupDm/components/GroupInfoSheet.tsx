import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { Button } from '../../../shared/ui/Button'
import { ConfirmSheet } from '../../../shared/ui/ConfirmSheet'
import { Input } from '../../../shared/ui/Input'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { showToast } from '../../../shared/store/toastStore'
import { useAuthStore } from '../../auth/store/authStore'
import { ApiError } from '../../../shared/api/client'
import { pickProfileImage } from '../../profile/lib/pickProfileImage'
import type { ConversationPerson, ConversationSummary } from '../../chat/api/conversations'
import { conversationTitle } from '../../chat/lib/conversationList'
import { useConversationsStore } from '../../chat/store/conversationsStore'
import { markDmRead } from '../../notifications/lib/markRead'
import { usePresenceOf } from '../../friends/hooks/usePresenceOf'
import { withFriendNicknames } from '../../personalNotes/lib/friendNames'
import { useFriendNicknameStore } from '../../personalNotes/store/friendNicknameStore'
import { leaveGroup, removeGroupMember, renameGroup, uploadGroupIcon } from '../api/groups'
import { MAX_GROUP_MEMBERS } from '../lib/groupPicker'
import { GroupMemberRow } from './GroupMemberRow'
import { GroupPickerSheet } from './GroupPickerSheet'

interface GroupInfoSheetProps {
  conversationId: string
  onClose: () => void
  /** Saí do grupo: quem abriu volta para a lista. */
  onLeft: () => void
  onOpenProfile?: (userId: string) => void
}

type Step = { kind: 'info' } | { kind: 'add' } | { kind: 'leave' } | { kind: 'remove'; member: ConversationPerson }

const reload = (): Promise<void> => useConversationsStore.getState().load()

/** Tenta a ação; se falhar, avisa com `message` (o ConfirmSheet fecha de qualquer jeito). */
const attempt = (action: () => Promise<unknown>, message: string) => (): Promise<void> =>
  action().then(reload, () => showToast(message, 'error'))

/** A foto do grupo: tocar escolhe outra na galeria, com recorte quadrado. */
function GroupIconField({ group }: { group: ConversationSummary }) {
  const [busy, setBusy] = useState(false)
  async function change(): Promise<void> {
    const picked = await pickProfileImage('avatar')
    if (!picked) return
    if ('error' in picked) return showToast(picked.error, 'error')
    setBusy(true)
    await uploadGroupIcon(group.id, picked.file).then(reload, (err: unknown) => showToast(err instanceof ApiError && err.message ? err.message : 'Não foi possível trocar o ícone.', 'error'))
    setBusy(false)
  }
  return (
    <View style={styles.icon}>
      <Avatar name={group.name || 'Grupo'} uri={group.icon_url} size={64} />
      <Button title="Trocar ícone" label="Trocar ícone do grupo" variant="secondary" onPress={() => void change()} loading={busy} />
    </View>
  )
}

function RenameField({ id, current }: { id: string; current: string }) {
  const [name, setName] = useState(current)
  const [busy, setBusy] = useState(false)
  async function save(): Promise<void> {
    setBusy(true)
    await attempt(() => renameGroup(id, name.trim()), 'Não foi possível renomear o grupo.')()
    setBusy(false)
  }
  return (
    <View style={styles.rename}>
      <Input label="Nome do grupo" value={name} onChangeText={setName} maxLength={100} />
      <Button title="Salvar nome" variant="secondary" onPress={() => void save()} disabled={name.trim() === current} loading={busy} />
    </View>
  )
}

/** Detalhes da DM em grupo: ícone, nome, membros com o status (o dono remove), adicionar amigos e sair. */
export function GroupInfoSheet({ conversationId, onClose, onLeft, onOpenProfile }: GroupInfoSheetProps) {
  const meId = useAuthStore((s) => s.user?.id)
  const group = useConversationsStore((s) => s.conversations.find((c) => c.id === conversationId))
  const nicknames = useFriendNicknameStore((s) => s.nicknames)
  const [step, setStep] = useState<Step>({ kind: 'info' })
  const statusOf = usePresenceOf(group?.members.map((m) => m.id) ?? [])
  const back = () => setStep({ kind: 'info' })
  if (!group) return null
  const iOwn = group.owner_id === meId
  const openProfile = (userId: string): void => {
    onClose()
    onOpenProfile?.(userId)
  }

  if (step.kind === 'add') return <GroupPickerSheet groupId={group.id} existingIds={group.members.map((m) => m.id)} onClose={back} />
  if (step.kind === 'leave')
    return (
      <ConfirmSheet title={`Sair de '${conversationTitle(group, meId, nicknames)}'`} confirmLabel="Sair do grupo" onClose={back} onConfirm={() => leaveGroup(group.id).then(() => (void reload(), onLeft()), () => showToast('Não foi possível sair do grupo.', 'error'))}>
        Tem certeza que quer sair do grupo? Você só volta se alguém te adicionar de novo.
      </ConfirmSheet>
    )
  if (step.kind === 'remove')
    return (
      <ConfirmSheet title={`Remover ${step.member.display_name} do grupo`} confirmLabel="Remover" onClose={back} onConfirm={attempt(() => removeGroupMember(group.id, step.member.id), 'Não foi possível remover.')}>
        Essa pessoa deixa de ver as mensagens novas do grupo.
      </ConfirmSheet>
    )

  return (
    <ModalSheet title="Detalhes do grupo" onClose={onClose}>
      {group.unread_count > 0 ? <Button title="Marcar como lida" variant="secondary" onPress={() => void markDmRead(group.id)} /> : null}
      <GroupIconField group={group} />
      <RenameField id={group.id} current={group.name} />
      <Text style={styles.section}>Membros — {group.members.length}</Text>
      {withFriendNicknames(group.members, nicknames).map((m) => (
        <GroupMemberRow
          key={m.id}
          member={m}
          status={statusOf(m.id)}
          owner={m.id === group.owner_id}
          onOpenProfile={onOpenProfile ? () => openProfile(m.id) : undefined}
          onRemove={iOwn && m.id !== meId ? () => setStep({ kind: 'remove', member: m }) : undefined}
        />
      ))}
      {group.members.length < MAX_GROUP_MEMBERS ? <Button title="Adicionar amigos ao grupo" variant="secondary" onPress={() => setStep({ kind: 'add' })} /> : null}
      <Button title="Sair do grupo" variant="danger" onPress={() => setStep({ kind: 'leave' })} />
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  icon: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  rename: { gap: spacing.sm },
  section: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' }
})
