import { Ionicons } from '@expo/vector-icons'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { Banner } from '../../../shared/ui/Banner'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { Friend } from '../../friends/api/friends'
import { useConversationsStore } from '../../chat/store/conversationsStore'
import { withFriendNicknames } from '../../personalNotes/lib/friendNames'
import { useFriendNicknameStore } from '../../personalNotes/store/friendNicknameStore'
import { StyledName } from '../../profile/components/name/StyledName'
import { addGroupMembers, createGroup, type CreatedConversation } from '../api/groups'
import { filterAvailableFriends, freeSlots, groupSubmitLabel, slotsHint, toggleSelected } from '../lib/groupPicker'

interface GroupPickerSheetProps {
  onClose: () => void
  /** Criou a DM ou o grupo: quem abriu leva para a conversa. */
  onCreated?: (conversation: CreatedConversation) => void
  /** Adicionar a um grupo que já existe (em vez de criar). */
  groupId?: string
  /** Quem já está no grupo (some da lista). */
  existingIds?: string[]
}

function FriendRow({ friend, checked, onToggle }: { friend: Friend; checked: boolean; onToggle: () => void }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityLabel={friend.display_name} accessibilityState={{ checked }} onPress={onToggle} style={styles.row}>
      <Avatar name={friend.display_name} uri={friend.avatar_url} size={32} />
      <View style={styles.names}>
        <StyledName name={friend.display_name} userId={friend.id} nameStyle={friend.name_style} style={styles.name} />
        <Text style={styles.username} numberOfLines={1}>
          {friend.username}
        </Text>
      </View>
      <Ionicons name={checked ? 'checkbox' : 'square-outline'} size={24} color={checked ? colors.brand : colors.textMuted} />
    </Pressable>
  )
}

/** "Selecionar amigos" do desktop: com um amigo abre a DM; com mais, cria o grupo (até 25 pessoas, contando você). */
export function GroupPickerSheet({ onClose, onCreated, groupId, existingIds = [] }: GroupPickerSheetProps) {
  const friends = useConversationsStore((s) => s.friends)
  const nicknames = useFriendNicknameStore((s) => s.nicknames)
  const loadFriends = useConversationsStore((s) => s.loadFriends)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    void loadFriends()
  }, [loadFriends])

  const available = useMemo(() => withFriendNicknames(filterAvailableFriends(friends, existingIds, query, nicknames), nicknames), [friends, existingIds, query, nicknames])
  const slots = freeSlots(existingIds.length, selected.length)

  async function submit(): Promise<void> {
    setBusy(true)
    setFailed(false)
    try {
      const created = groupId ? await addGroupMembers(groupId, selected).then(() => null) : await createGroup(selected)
      await useConversationsStore.getState().load()
      if (created) onCreated?.(created)
      onClose()
    } catch {
      setFailed(true)
    }
    setBusy(false)
  }

  return (
    <ModalSheet title={groupId ? 'Adicionar amigos ao grupo' : 'Selecionar amigos'} onClose={busy ? undefined : onClose}>
      <Text style={styles.hint}>{slotsHint(slots)}</Text>
      <Input label="Buscar amigo" value={query} onChangeText={setQuery} autoCorrect={false} autoCapitalize="none" />
      {available.length === 0 ? <Text style={styles.hint}>Nenhum amigo encontrado.</Text> : null}
      {available.map((f) => (
        <FriendRow key={f.id} friend={f} checked={selected.includes(f.id)} onToggle={() => setSelected((cur) => toggleSelected(cur, f.id, slots))} />
      ))}
      {failed ? <Banner message={groupId ? "Não foi possível adicionar ao grupo." : "Não foi possível criar o grupo."} /> : null}
      <Button title={groupSubmitLabel(groupId, selected.length)} onPress={() => void submit()} disabled={selected.length === 0} loading={busy} />
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  hint: { color: colors.textMuted, fontSize: fontSize.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: MIN_TOUCH, paddingVertical: spacing.xs, paddingHorizontal: spacing.xs, borderRadius: radius.md },
  names: { flex: 1, minWidth: 0 },
  name: { color: colors.textStrong, fontSize: fontSize.md },
  username: { color: colors.textMuted, fontSize: fontSize.xs }
})
