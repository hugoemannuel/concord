import { useState, type ReactNode } from 'react'
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native'
import { radius, spacing } from '../../../../shared/theme/tokens'
import type { PresenceStatus } from '../../../friends/lib/presenceStatus'
import { cardLook, needsFrame, type CardLook } from '../../lib/cardLook'
import type { ProfileData } from '../../lib/profileTypes'
import { CardFrame } from './CardFrame'
import { CardGlow } from './CardGlow'
import { EffectCanvas } from './EffectCanvas'
import { CardAvatar } from './CardAvatar'
import { BANNER_HEIGHT, CardBanner } from './CardBanner'
import { CardBio } from './CardBio'
import { CardLinks, openExternal } from './CardLinks'
import { CardInfoBox, type CardVoiceInfo } from './CardInfoBox'
import { CardNames } from './CardNames'
import { CardNote } from './CardNote'
import { CardNoteEditor } from './CardNoteEditor'
import { noteScopeKey, type NoteScope } from '../../lib/noteEditor'
import { resetMyServerNote, saveMyNote } from '../../lib/myNote'
import { useAuthStore } from '../../../auth/store/authStore'
import { useFriendNickname } from '../../../personalNotes/store/friendNicknameStore'
import { hasCardInfo } from '../../lib/cardInfo'
import { useCardInfo } from '../../hooks/useCardInfo'
import { UserServerTag } from '../../../serverprofile/components/ServerTagChip'
import { useServerMembersStore } from '../../../servers/store/serverMembersStore'
import { BadgeRow } from '../../../levels/components/BadgeRow'
import { LevelBadge } from '../../../levels/components/LevelBadge'
import { replayLevelUp } from '../../../levels/lib/replayLevelUp'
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

/** O cartão do perfil como os outros o veem, com o fundo, a borda e o efeito animado do tema. */
export function ProfileCard({ profile, status, onOpenLink = openExternal, serverId, preview = false, noteScope, voice, live }: ProfileCardProps) {
  const isMe = useAuthStore((s) => s.user?.id === profile.id)
  const nickname = useServerMembersStore((s) => (serverId ? s.byServer[serverId]?.find((m) => m.user_id === profile.id)?.nickname : undefined))
  const friendNickname = useFriendNickname(preview ? undefined : profile.id)
  const shownName = friendNickname || nickname || profile.display_name
  const [size, setSize] = useState(NO_SIZE)
  const [editingScope, setEditingScope] = useState<string | null>(null)
  const canEditNote = isMe && !preview && Boolean(noteScope)
  const activeScope: NoteScope = noteScope ?? { kind: 'global' }
  const scopeKey = noteScopeKey(activeScope)
  const editingNote = canEditNote && editingScope === scopeKey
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
      <View style={styles.avatar}>
        <View style={styles.avatarLeft}>
          <CardAvatar name={shownName} uri={profile.avatar_url} status={status} cutout={look.backgroundColor} decorationUrl={profile.avatar_decoration_url} />
          <CardNote
            note={profile.status_text}
            ink={look.ink}
            onPress={canEditNote ? () => setEditingScope((current) => (current === scopeKey ? null : scopeKey)) : undefined}
          />
        </View>
        <View style={styles.level}>
          {profile.is_bot ? null : <LevelBadge userId={profile.id} size="md" onPress={() => replayLevelUp(profile.id, shownName)} />}
        </View>
      </View>
      <View style={styles.body}>
        {editingNote ? (
          <CardNoteEditor
            key={scopeKey}
            initialNote={profile.status_text?.trim() ?? ''}
            scope={activeScope}
            onSave={(text) => saveMyNote(text, activeScope)}
            onResetToGlobal={activeScope.kind === 'server' ? () => resetMyServerNote(activeScope.serverId) : undefined}
            onClose={() => setEditingScope(null)}
          />
        ) : null}
        <CardNames
          userId={preview || serverId ? undefined : profile.id}
          displayName={profile.display_name}
          username={profile.username}
          nameStyle={profile.name_style}
          nickname={nickname}
          friendNickname={friendNickname}
          pronouns={profile.pronouns}
          you={isMe}
          isBot={profile.is_bot}
          badges={<BadgeRow userId={profile.id} name={shownName} compact />}
          tag={<UserServerTag userId={profile.is_bot ? undefined : profile.id} />}
          look={look}
        />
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
  avatarLeft: { flexDirection: 'row', alignItems: 'flex-start', flexShrink: 1 },
  avatar: { marginTop: -44, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  level: { marginTop: 56 },
  body: { gap: spacing.md, padding: spacing.lg, paddingTop: spacing.sm }
})
