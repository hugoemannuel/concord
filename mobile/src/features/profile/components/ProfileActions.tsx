import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { IconButton } from '../../../shared/ui/IconButton'
import { useAuthStore } from '../../auth/store/authStore'
import { callController } from '../../call/lib/callRuntime'
import { getOrCreateConversationWith } from '../../chat/api/conversations'
import { PresenceDot } from '../../friends/components/PresenceDot'
import { addFailureMessage, addSuccessMessage } from '../../friends/lib/friendLists'
import { CHOSEN_STATUS_META, presenceOfMe } from '../../friends/lib/presenceStatus'
import { useFriendsStore } from '../../friends/store/friendsStore'
import { isSystemBot } from '../../music/lib/bots'
import { friendName } from '../../personalNotes/lib/friendNames'
import { friendNicknames } from '../../personalNotes/store/friendNicknameStore'
import { ReportSheet } from '../../reports/components/ReportSheet'
import { changeMyStatus } from '../lib/myStatus'
import type { ProfileData } from '../lib/profileTypes'
import { canCall, canMessage, friendButtonOf, isStranger, relationOf } from '../lib/relationship'
import { RetrospectivaRow } from '../../retrospectiva/components/RetrospectivaRow'
import { CopyProfileButton } from './CopyProfileButton'
import { PersonSheet } from './PersonSheet'
import { StatusSheet } from './StatusSheet'

export interface ProfileNavigation {
  /** Abre a DM (já criada) com a pessoa. */
  onOpenConversation: (conversation: { id: string; title: string }) => void
  /** A ligação começou: abre a tela da chamada. */
  onCalling: () => void
}

interface ProfileActionsProps extends ProfileNavigation {
  profile: ProfileData
  /** Aberto de um servidor: o "Mais" traz apelido, moderação e voz de lá. */
  serverId?: string
  /** O cartão mostra o perfil da pessoa neste servidor (sem ele, o global): é o que "Copiar perfil" leva. */
  shownServerId?: string
}

/** Embaixo do cartão: o meu status no meu perfil; mensagem, amizade, "Mais" e copiar no dos outros (CardFooter do desktop). */
export function ProfileActions({ shownServerId, ...props }: ProfileActionsProps) {
  const { profile } = props
  const isMe = useAuthStore((s) => s.user?.id === profile.id)
  if (isMe)
    return (
      <>
        <RetrospectivaRow />
        <MyStatusRow />
      </>
    )
  // Maestro e Salinha Bot: ninguém fala com eles nem os denuncia.
  if (isSystemBot(profile.id)) return null
  return (
    <>
      {isStranger(profile.relationship) ? <StrangerActions profile={profile} serverId={props.serverId} /> : <OtherActions {...props} />}
      {profile.is_bot ? null : <CopyProfileButton profile={profile} serverId={shownServerId} />}
    </>
  )
}

/** Pessoa ou bot sem vínculo (ex.: rank global): apenas denunciar perfil. */
function StrangerActions({ profile, serverId }: { profile: ProfileData; serverId?: string }) {
  const [reporting, setReporting] = useState(false)
  return (
    <View style={styles.row}>
      <View style={styles.grow}>
        <Button title="Denunciar perfil" variant="secondary" onPress={() => setReporting(true)} />
      </View>
      {reporting ? (
        <ReportSheet
          target={{
            kind: 'profile',
            userId: profile.id,
            displayName: profile.display_name,
            username: profile.username,
            avatarUrl: profile.avatar_url,
            serverId
          }}
          onClose={() => setReporting(false)}
        />
      ) : null}
    </View>
  )
}

/** "Status: Não perturbe" no meu perfil, que abre a escolha. */
function MyStatusRow() {
  const status = useAuthStore((s) => s.user?.status) ?? 'online'
  const [open, setOpen] = useState(false)
  const label = CHOSEN_STATUS_META[status].label
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={`Status: ${label}`} onPress={() => setOpen(true)} style={({ pressed }) => [styles.statusRow, pressed && styles.pressed]}>
        <PresenceDot status={presenceOfMe(status)} cutout={colors.bgSurface} />
        <Text style={styles.statusLabel}>Status</Text>
        <Text style={styles.statusValue}>{label}</Text>
        <Ionicons name="chevron-forward" size={18} color={colors.interactiveNormal} />
      </Pressable>
      {open ? <StatusSheet status={status} onSelect={(s) => void changeMyStatus(s)} onClose={() => setOpen(false)} /> : null}
    </>
  )
}

/** Conversa com a pessoa: cria a DM se ainda não existe. */
async function openConversation(profile: ProfileData): Promise<{ id: string; title: string } | null> {
  try {
    const { id } = await getOrCreateConversationWith(profile.id)
    return { id, title: friendName(profile, friendNicknames()) }
  } catch {
    showToast('Não foi possível abrir a conversa.', 'error')
    return null
  }
}

function OtherActions({ profile, serverId, onOpenConversation, onCalling }: ProfileActionsProps) {
  const relation = useFriendsStore((s) => relationOf(profile.id, s))
  const [more, setMore] = useState(false)
  const [sending, setSending] = useState(false)
  useEffect(() => {
    if (useFriendsStore.getState().status === 'idle') void useFriendsStore.getState().load()
  }, [])
  // Bot não tem amizade.
  const friend = friendButtonOf(relation, Boolean(profile.username) && !profile.is_bot)
  const messageable = canMessage(profile.relationship, relation)

  const message = async (): Promise<void> => {
    const conversation = await openConversation(profile)
    if (conversation) onOpenConversation(conversation)
  }
  const befriend = async (): Promise<void> => {
    setSending(true)
    const store = useFriendsStore.getState()
    if (relation === 'incoming') {
      if ((await store.accept(profile.username)) === 'error') showToast('Não foi possível concluir a ação.', 'error')
    } else {
      const outcome = await store.send(profile.username)
      showToast(outcome.kind === 'ok' ? addSuccessMessage(outcome.result, profile.display_name) : addFailureMessage(outcome.error), outcome.kind === 'ok' ? 'info' : 'error')
    }
    setSending(false)
  }
  const call = async (): Promise<void> => {
    const conversation = await openConversation(profile)
    if (!conversation) return
    void callController.callDm({ id: conversation.id, name: conversation.title })
    onCalling()
  }

  return (
    <View style={styles.row}>
      {messageable ? (
        <View style={styles.grow}>
          <Button title="Enviar mensagem" onPress={() => void message()} />
        </View>
      ) : null}
      {friend ? (
        <View style={messageable ? undefined : styles.grow}>
          <Button title={friend.label} variant="secondary" disabled={sending || friend.pending} onPress={() => void befriend()} />
        </View>
      ) : null}
      <IconButton icon="ellipsis-horizontal" label="Mais" onPress={() => setMore(true)} />
      {more ? <PersonSheet profile={profile} serverId={serverId} relation={relation} onCall={canCall(profile.relationship, relation) ? () => void call() : undefined} onClose={() => setMore(false)} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { width: '100%', maxWidth: 480, alignSelf: 'center', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  grow: { flexGrow: 1, flexBasis: 160 },
  statusRow: { width: '100%', maxWidth: 480, alignSelf: 'center', minHeight: MIN_TOUCH + 8, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, borderRadius: radius.md, backgroundColor: colors.bgSurface },
  pressed: { backgroundColor: colors.bgAccent },
  statusLabel: { flex: 1, color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  statusValue: { color: colors.textMuted, fontSize: fontSize.md }
})
