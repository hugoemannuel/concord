import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { IconButton } from '../../../shared/ui/IconButton'
import { useAuthStore } from '../../auth/store/authStore'
import { callController } from '../../call/lib/callRuntime'
import { getOrCreateConversationWith } from '../../chat/api/conversations'
import { addFailureMessage, addSuccessMessage } from '../../friends/lib/friendLists'
import { useFriendsStore } from '../../friends/store/friendsStore'
import { isSystemBot } from '../../music/lib/bots'
import { friendName } from '../../personalNotes/lib/friendNames'
import { friendNicknames } from '../../personalNotes/store/friendNicknameStore'
import { ReportSheet } from '../../reports/components/ReportSheet'
import type { ProfileData } from '../lib/profileTypes'
import { canCall, canMessage, friendButtonOf, isStranger, relationOf, type FriendRelation } from '../lib/relationship'
import { CopyProfileButton } from './CopyProfileButton'
import { MyProfileActions } from './MyProfileActions'
import { PersonSheet } from './PersonSheet'

export interface ProfileNavigation {
  /** Abre a DM (já criada) com a pessoa. */
  onOpenConversation: (conversation: { id: string; title: string }) => void
  /** A ligação começou: abre a tela da chamada. */
  onCalling: () => void
  /** Abre a edição do meu perfil (o global ou o do servidor). */
  onEditProfile?: (serverId?: string) => void
}

interface ProfileActionsProps extends ProfileNavigation {
  profile: ProfileData
  /** Aberto de um servidor: o "Mais" traz apelido, moderação e voz de lá. */
  serverId?: string
  /** O cartão mostra o perfil da pessoa neste servidor (sem ele, o global): é o que "Copiar perfil" leva. */
  shownServerId?: string
  /** O meu perfil próprio do servidor está na tela: "Editar perfil" abre ele. */
  ownProfileServerId?: string
}

const isPendingRelation = (relation: FriendRelation): boolean => relation === 'incoming' || relation === 'outgoing'

function resolvedOtherProfile(profile: ProfileData, pending: boolean, pendingUsername?: string): ProfileData {
  return pending && !profile.username && pendingUsername ? { ...profile, username: pendingUsername } : profile
}

/** Embaixo do cartão: o meu status no meu perfil; mensagem, amizade, "Mais" e copiar no dos outros (CardFooter do desktop). */
export function ProfileActions({ shownServerId, ownProfileServerId, ...props }: ProfileActionsProps) {
  const { profile } = props
  const isMe = useAuthStore((s) => s.user?.id === profile.id)
  const relation = useFriendsStore((s) => relationOf(profile.id, s))
  const pendingUsername = useFriendsStore((s) => s.pending.find((p) => p.user_id === profile.id)?.username)
  if (isMe) return <MyProfileActions meId={profile.id} serverId={shownServerId} onEditProfile={props.onEditProfile && (() => props.onEditProfile?.(ownProfileServerId))} />
  // Maestro e Salinha Bot: ninguém fala com eles nem os denuncia.
  if (isSystemBot(profile.id)) return null
  const pending = isPendingRelation(relation)
  const otherProfile = resolvedOtherProfile(profile, pending, pendingUsername)
  return (
    <>
      {isStranger(profile.relationship) && !pending ? <StrangerActions profile={profile} serverId={props.serverId} /> : <OtherActions {...props} profile={otherProfile} />}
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
  grow: { flexGrow: 1, flexBasis: 160 }
})
