import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { useAuthStore } from '../../auth/store/authStore'
import { PresenceDot } from '../../friends/components/PresenceDot'
import { CHOSEN_STATUS_META, presenceOfMe } from '../../friends/lib/presenceStatus'
import { RetrospectivaRow } from '../../retrospectiva/components/RetrospectivaRow'
import { NicknameSheet } from '../../servers/components/moderation/NicknameSheet'
import { useServerSettingsAccess } from '../../servers/hooks/useServerSettingsAccess'
import { nicknameNames } from '../../servers/lib/memberSettings'
import { serverDisplayName } from '../../servers/lib/serverNames'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import type { IconName } from '../lib/effectIcons'
import { changeMyStatus } from '../lib/myStatus'
import { StatusSheet } from './StatusSheet'

interface RowProps {
  icon: IconName
  label: string
  onPress: () => void
}

function ActionRow({ icon, label, onPress }: RowProps) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Ionicons name={icon} size={18} color={colors.interactiveNormal} />
      <Text style={styles.label}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.interactiveNormal} />
    </Pressable>
  )
}

/** "Alterar apelido", quando o perfil foi aberto de um servidor em que posso trocar o meu. */
function NicknameRow({ meId, serverId }: { meId: string; serverId: string }) {
  const access = useServerSettingsAccess(serverId)
  const member = useServerMembersStore((s) => s.byServer[serverId]?.find((m) => m.user_id === meId))
  const [open, setOpen] = useState(false)
  if (!member || !access.canChangeNickname(meId)) return null
  const name = serverDisplayName(member, member)
  return (
    <>
      <ActionRow icon="at" label="Alterar apelido" onPress={() => setOpen(true)} />
      {open ? <NicknameSheet target={{ serverId, userId: meId, name, ...nicknameNames(member, name), self: true }} onClose={() => setOpen(false)} /> : null}
    </>
  )
}

/** "Status: Não perturbe" no meu perfil, que abre a escolha. */
function MyStatusRow() {
  const status = useAuthStore((s) => s.user?.status) ?? 'online'
  const [open, setOpen] = useState(false)
  const label = CHOSEN_STATUS_META[status].label
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={`Status: ${label}`} onPress={() => setOpen(true)} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        <PresenceDot status={presenceOfMe(status)} cutout={colors.bgSurface} />
        <Text style={styles.label}>Status</Text>
        <Text style={styles.value}>{label}</Text>
        <Ionicons name="chevron-forward" size={18} color={colors.interactiveNormal} />
      </Pressable>
      {open ? <StatusSheet status={status} onSelect={(s) => void changeMyStatus(s)} onClose={() => setOpen(false)} /> : null}
    </>
  )
}

interface MyProfileActionsProps {
  meId: string
  serverId?: string
  onEditProfile?: () => void
}

/** Embaixo do meu cartão (o MeMenu do desktop): editar perfil, apelido no servidor, retrospectiva e status. */
export function MyProfileActions({ meId, serverId, onEditProfile }: MyProfileActionsProps) {
  return (
    <View style={styles.list}>
      {onEditProfile ? <ActionRow icon="pencil" label="Editar perfil" onPress={onEditProfile} /> : null}
      {serverId ? <NicknameRow meId={meId} serverId={serverId} /> : null}
      <RetrospectivaRow />
      <MyStatusRow />
    </View>
  )
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  row: { width: '100%', maxWidth: 480, alignSelf: 'center', minHeight: MIN_TOUCH + 8, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, borderRadius: radius.md, backgroundColor: colors.bgSurface },
  pressed: { backgroundColor: colors.bgAccent },
  label: { flex: 1, color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  value: { color: colors.textMuted, fontSize: fontSize.md }
})
