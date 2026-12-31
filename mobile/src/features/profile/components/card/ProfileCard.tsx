import { useState, type ReactNode } from 'react'
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native'
import { radius, spacing } from '../../../../shared/theme/tokens'
import { openLink } from '../../../bots/lib/openLink'
import type { PresenceStatus } from '../../../friends/lib/presenceStatus'
import { cardLook, needsFrame, type CardLook } from '../../lib/cardLook'
import type { ProfileData } from '../../lib/profileTypes'
import { CardFrame } from './CardFrame'
import { CardGlow } from './CardGlow'
import { EffectCanvas } from './EffectCanvas'
import { BANNER_HEIGHT, CardBanner } from './CardBanner'
import { CardBio } from './CardBio'
import { CardLinks } from './CardLinks'
import { CardInfoBox, type CardVoiceInfo } from './CardInfoBox'
import { CardHeader } from './CardHeader'
import { CardNames } from './CardNames'
import { QuickNote, useNoteEditing } from './QuickNote'
import type { NoteScope } from '../../lib/noteEditor'
import { useAuthStore } from '../../../auth/store/authStore'
import { useFriendNickname } from '../../../personalNotes/store/friendNicknameStore'
import { hasCardInfo } from '../../lib/cardInfo'
import { useCardInfo } from '../../hooks/useCardInfo'
import { UserServerTag } from '../../../serverprofile/components/ServerTagChip'
import { useServerMembersStore } from '../../../servers/store/serverMembersStore'
import { BadgeRow } from '../../../levels/components/BadgeRow'
import { ProfileActivities } from '../../../activity/components/ProfileActivities'

/** Largura máxima do cartão: em tela larga fica centrado em vez de esticar. */
const MAX_CARD_WIDTH = 480

interface ProfileCardProps {
  profile: ProfileData
  /** Status ao vivo para a bolinha; sem ele, sem bolinha. */
  status?: PresenceStatus
  onOpenLink?: (url: string) => void
  /** Aberto de um servidor: apelido, cargos e "neste servidor" de lá. */
  serverId?: string
  /** Prévia da edição do perfil: sem a atividade de agora. */
  preview?: boolean
  /** Escopo da edição rápida da nota (só no próprio cartão fora da prévia). */
  noteScope?: NoteScope
  /** "Em call": o canal de voz do servidor em que a pessoa está. */
  voice?: CardVoiceInfo | null
  /** A prévia da transmissão dela, acima do resto. */
  live?: ReactNode
}

const NO_SIZE = { width: 0, height: 0 }

/**
 * Fundo e borda do React Native. Quando o quadro do Skia (degradê, arco-íris) desenha, a borda é dele e o
 * fundo também, menos no fundo sólido, que continua daqui.
 */
function surfaceStyle(look: CardLook, framed: boolean) {
  if (!framed) return { backgroundColor: look.backgroundColor, borderColor: look.borderColor, borderWidth: look.borderWidth }
  // O padding ocupa o lugar da borda do React Native: sem ele o conteúdo cresceria 2 a 12 dp ao medir.
  return {
    backgroundColor: look.background.kind === 'solid' ? look.backgroundColor : 'transparent',
    borderWidth: 0,
    padding: look.border.width
  }
}

interface CardDetailsProps {
  profile: ProfileData
  look: CardLook
  serverId?: string
  preview: boolean
  voice?: CardVoiceInfo | null
  live?: ReactNode
  onOpenLink: (url: string) => void
}

/** Abaixo do nome: o que a pessoa está jogando e ouvindo, Sobre mim, links e "membro desde". */
function CardDetails({ profile, look, serverId, preview, voice, live, onOpenLink }: CardDetailsProps) {
  const known = useCardInfo(profile.id, serverId, profile.created_at)
  // Bot não ganha XP: sem nível no cartão.
  const info = profile.is_bot ? { ...known, level: null, tier: null } : known
  const bio = profile.bio?.trim() ?? ''
  const links = profile.links ?? []
  return (
    <>
      {live}
      <ProfileActivities userId={preview ? undefined : profile.id} />
      {bio ? <CardBio text={bio} look={look} onOpen={onOpenLink} /> : null}
      {links.length > 0 ? <CardLinks links={links} look={look} onOpen={onOpenLink} /> : null}
      {hasCardInfo(info) || voice ? <CardInfoBox info={info} look={look} voice={voice} /> : null}
    </>
  )
}

/** Os apelidos que valem neste cartão (o do servidor e o que eu dei) e o nome que aparece. */
function useCardNicknames(profile: ProfileData, serverId: string | undefined, preview: boolean) {
  const nickname = useServerMembersStore((s) => (serverId ? s.byServer[serverId]?.find((m) => m.user_id === profile.id)?.nickname : undefined))
  const friendNickname = useFriendNickname(preview ? undefined : profile.id)
  return { nickname, friendNickname, shown: friendNickname || nickname || profile.display_name }
}

interface IdentityProps {
  profile: ProfileData
  look: CardLook
  names: ReturnType<typeof useCardNicknames>
  you: boolean
  /** Fora da prévia e do servidor dá para dar um apelido por aqui. */
  editable: boolean
}

/** O nome, os apelidos, os badges e a tag do servidor. */
function Identity({ profile, look, names, you, editable }: IdentityProps) {
  return (
    <CardNames
      userId={editable ? profile.id : undefined}
      displayName={profile.display_name}
      username={profile.username}
      nameStyle={profile.name_style}
      nickname={names.nickname}
      friendNickname={names.friendNickname}
      pronouns={profile.pronouns}
      you={you}
      isBot={profile.is_bot}
      badges={<BadgeRow userId={profile.id} name={names.shown} compact />}
      tag={<UserServerTag userId={profile.is_bot ? undefined : profile.id} />}
      look={look}
    />
  )
}

/** O cartão do perfil como os outros o veem, com o fundo, a borda e o efeito animado do tema. */
export function ProfileCard({ profile, status, onOpenLink = openLink, serverId, preview = false, noteScope, voice, live }: ProfileCardProps) {
  const isMe = useAuthStore((s) => s.user?.id === profile.id)
  const names = useCardNicknames(profile, serverId, preview)
  const [size, setSize] = useState(NO_SIZE)
  const note = useNoteEditing(isMe && !preview ? noteScope : undefined)
  const look = cardLook(profile.profile_theme)
  // O desenho do Skia precisa do tamanho real do cartão: antes de medir, valem os estilos do React Native.
  const measured = size.width > 0 && size.height > 0
  const framed = measured && needsFrame(look)
  const onLayout = ({ nativeEvent: { layout } }: LayoutChangeEvent): void =>
    setSize((prev) => (prev.width === layout.width && prev.height === layout.height ? prev : { width: layout.width, height: layout.height }))
  return (
    <View testID="profile-card-shell" style={styles.shell}>
      {look.border.glow ? <CardGlow glow={look.border.glow} /> : null}
      <View testID="profile-card" onLayout={onLayout} style={[styles.card, surfaceStyle(look, framed)]}>
      {framed ? <CardFrame look={look} layer="background" width={size.width} height={size.height} /> : null}
      <CardBanner url={profile.banner_url} color={profile.banner_color} />
      <CardHeader profile={profile} look={look} name={names.shown} status={status} onEditNote={note.toggle} />
      <View style={styles.body}>
        <QuickNote note={profile.status_text ?? ''} music={profile.note_music} editing={note} />
        <Identity profile={profile} look={look} names={names} you={isMe} editable={!preview && !serverId} />
        <CardDetails profile={profile} look={look} serverId={serverId} preview={preview} voice={voice} live={live} onOpenLink={onOpenLink} />
      </View>
      {framed ? <CardFrame look={look} layer="border" width={size.width} height={size.height} /> : null}
      {measured && look.effect ? <EffectCanvas fx={look.effect} width={size.width} height={size.height} bannerHeight={BANNER_HEIGHT} /> : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  shell: { width: '100%', maxWidth: MAX_CARD_WIDTH, alignSelf: 'center' },
  card: { width: '100%', borderRadius: radius.lg, overflow: 'hidden' },
  body: { gap: spacing.md, padding: spacing.lg, paddingTop: spacing.sm }
})
