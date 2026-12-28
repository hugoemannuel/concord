import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { Nameplate } from '../../../shared/ui/Nameplate'
import { Button } from '../../../shared/ui/Button'
import { ConfirmSheet } from '../../../shared/ui/ConfirmSheet'
import { IconButton } from '../../../shared/ui/IconButton'
import { Input } from '../../../shared/ui/Input'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { showToast } from '../../../shared/store/toastStore'
import { useAuthStore } from '../../auth/store/authStore'
import { ApiError } from '../../../shared/api/client'
import { StyledName } from '../../profile/components/name/StyledName'
import { pickProfileImage } from '../../profile/lib/pickProfileImage'
import type { ConversationPerson, ConversationSummary } from '../../chat/api/conversations'
import { useConversationsStore } from '../../chat/store/conversationsStore'
import { withFriendNicknames } from '../../personalNotes/lib/friendNames'
import { useFriendNicknameStore } from '../../personalNotes/store/friendNicknameStore'
import { leaveGroup, removeGroupMember, renameGroup, uploadGroupIcon } from '../api/groups'
import { GroupPickerSheet } from './GroupPickerSheet'

interface GroupInfoSheetProps {
  conversationId: string
  onClose: () => void
  /** Saí do grupo: quem abriu volta para a lista. */
  onLeft: () => void
}

type Step = { kind: 'info' } | { kind: 'add' } | { kind: 'leave' } | { kind: 'remove'; member: ConversationPerson }

const reload = (): Promise<void> => useConversationsStore.getState().load()

/** Tenta a ação; se falhar, avisa com `message` (o ConfirmSheet fecha de qualquer jeito). */
const attempt = (action: () => Promise<unknown>, message: string) => (): Promise<void> =>
  action().then(reload, () => showToast(message, 'error'))

/** `member` já vem com o apelido que dei, se houver. */
function MemberRow({ member, owner, onRemove }: { member: ConversationPerson; owner: boolean; onRemove?: () => void }) {
  return (
    <View style={styles.member}>
      <Nameplate url={member.nameplate_url} fade={colors.bgFloating} />
      <Avatar name={member.display_name} uri={member.avatar_url} size={32} decorationUrl={member.avatar_decoration_url} />
      <StyledName name={member.display_name} userId={member.id} nameStyle={member.name_style} style={styles.name} />
      {owner ? <Text style={styles.owner}>Dono</Text> : null}
      {onRemove ? <IconButton icon="person-remove" label={`Remover ${member.display_name} do grupo`} onPress={onRemove} /> : null}
    </View>
  )
}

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

/** Detalhes da DM em grupo: nome, membros (o dono remove), adicionar amigos e sair. */
export function GroupInfoSheet({ conversationId, onClose, onLeft }: GroupInfoSheetProps) {
  const meId = useAuthStore((s) => s.user?.id)
  const group = useConversationsStore((s) => s.conversations.find((c) => c.id === conversationId))
  const nicknames = useFriendNicknameStore((s) => s.nicknames)
  const [step, setStep] = useState<Step>({ kind: 'info' })
  const back = () => setStep({ kind: 'info' })
  if (!group) return null
  const iOwn = group.owner_id === meId

  if (step.kind === 'add') return <GroupPickerSheet groupId={group.id} existingIds={group.members.map((m) => m.id)} onClose={back} />
  if (step.kind === 'leave')
    return (
      <ConfirmSheet title="Sair do grupo" confirmLabel="Sair do grupo" onClose={back} onConfirm={() => leaveGroup(group.id).then(() => (void reload(), onLeft()), () => showToast('Não foi possível sair do grupo.', 'error'))}>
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
      <GroupIconField group={group} />
      <RenameField id={group.id} current={group.name} />
      <Text style={styles.section}>Membros — {group.members.length}</Text>
      {withFriendNicknames(group.members, nicknames).map((m) => (
        <MemberRow key={m.id} member={m} owner={m.id === group.owner_id} onRemove={iOwn && m.id !== meId ? () => setStep({ kind: 'remove', member: m }) : undefined} />
      ))}
      <Button title="Adicionar amigos" variant="secondary" onPress={() => setStep({ kind: 'add' })} />
      <Button title="Sair do grupo" variant="danger" onPress={() => setStep({ kind: 'leave' })} />
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  icon: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  rename: { gap: spacing.sm },
  section: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  member: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: MIN_TOUCH, overflow: 'hidden', borderRadius: radius.md },
  name: { flex: 1, color: colors.textStrong, fontSize: fontSize.md },
  owner: { color: colors.yellow, fontSize: fontSize.xs, fontWeight: '700' }
})
