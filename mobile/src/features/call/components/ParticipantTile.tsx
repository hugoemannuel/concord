import { Ionicons } from '@expo/vector-icons'
import { useEffect, useRef, type ReactNode } from 'react'
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import { MaestroAvatar } from '../../music/components/MaestroAvatar'
import { T18_TAG } from '../../music/lib/music'
import type { NameStyleSource } from '../../memberProfiles/lib/serverNameStyle'
import { StyledName } from '../../profile/components/name/StyledName'
import { useDoublePress } from '../hooks/useDoublePress'
import { callAvatarAnimate } from '../lib/callAvatarMotion'
import { CallAvatar } from './CallAvatar'
import type { CallUser, VoiceState } from '../lib/callTypes'

interface ParticipantTileProps {
  user: CallUser
  /** A fonte e o efeito do nome no servidor da chamada; sem ele, os da pessoa. */
  nameLook?: NameStyleSource
  /** As cores do cargo no servidor da chamada: valem quando o nome não tem cor própria. */
  nameInk?: readonly string[]
  speaking: boolean
  voice: VoiceState
  /** Está transmitindo a tela: mostra o "Ao vivo" e, se der para assistir, o botão. */
  live?: boolean
  onWatch?: () => void
  /** Altura do tile e lado da foto (vêm da grade da chamada); sem eles, um tile compacto. */
  height?: number
  avatarSize?: number
  /** Câmera ligada: o vídeo ocupa o tile no lugar da foto (vem da rota, que fala com o LiveKit). */
  video?: ReactNode
  /** Com a câmera ligada: abre ela em tela cheia (no botão ou com dois toques no tile). */
  onFullscreen?: () => void
  /** Silenciei essa pessoa só para mim. */
  localMuted?: boolean
  /** Toque no tile abre o volume dessa pessoa (não vale para o meu). */
  onOpenAudio?: () => void
  /** Selo no canto (o som que a pessoa está tocando na mesa). */
  badge?: ReactNode
}

/** O estado que vale: o que eu impus, o que um moderador impôs (com o motivo) e, por fim, os botões da própria pessoa. */
function stateOf(speaking: boolean, voice: VoiceState, localMuted: boolean): string {
  if (localMuted) return 'silenciado para você'
  if (voice.serverDeafened) return 'ensurdecido por um moderador'
  if (voice.serverMuted) return 'silenciado por um moderador'
  if (voice.deafened) return 'ensurdecido'
  if (voice.muted) return 'mudo'
  return speaking ? 'falando' : ''
}

/** Anel verde que pulsa em volta do tile de quem está falando. */
function SpeakingRing({ active }: { active: boolean }) {
  const pulse = useRef(new Animated.Value(0.55)).current
  useEffect(() => {
    if (!active) return
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 650, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.55, duration: 650, useNativeDriver: true })
      ])
    )
    loop.start()
    return () => loop.stop()
  }, [active, pulse])
  if (!active) return null
  return <Animated.View pointerEvents="none" testID="speaking-ring" style={[styles.ring, { opacity: pulse }]} />
}

/** Uma pessoa na grade da chamada: foto grande (o GIF anima enquanto fala), nome em selo e estado de mudo ou fone. */
export function ParticipantTile({ user, nameLook = { userId: user.id, nameStyle: user.name_style }, nameInk, speaking, voice, live = false, onWatch, height, avatarSize = 64, video, onFullscreen, localMuted = false, onOpenAudio, badge }: ParticipantTileProps) {
  const state = stateOf(speaking, voice, localMuted)
  const off = state !== '' && state !== 'falando'
  const talking = speaking && !off
  const onPress = useDoublePress(onOpenAudio, onFullscreen)
  return (
    <Pressable
      accessible
      accessibilityRole={onOpenAudio ? 'button' : undefined}
      accessibilityLabel={state ? `${user.display_name}, ${state}` : user.display_name}
      accessibilityHint={onOpenAudio ? `Ajustar o som de ${user.display_name}` : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={[styles.tile, height ? { height } : styles.compact]}
    >
      <SpeakingRing active={talking} />
      {video ? <View style={styles.video}>{video}</View> : null}
      {video ? null : user.is_bot ? <MaestroAvatar size={avatarSize} /> : <CallAvatar name={user.display_name} uri={user.avatar_url} size={avatarSize} speaking={callAvatarAnimate({ speaking: talking })} decorationUrl={user.avatar_decoration_url} />}
      <View style={styles.nameBadge}>
        {off ? <Ionicons name={OFF_ICON[state] ?? 'volume-mute'} size={14} color={colors.textDanger} /> : null}
        <StyledName name={user.display_name} {...nameLook} roleColors={nameInk} style={styles.name} />
        {user.is_bot ? <Text style={styles.bot}>{T18_TAG}</Text> : null}
      </View>
      {live ? <LiveBadge name={user.display_name} onWatch={onWatch} /> : null}
      {onFullscreen ? <FullscreenButton name={user.display_name} onPress={onFullscreen} /> : null}
      {badge}
    </Pressable>
  )
}

const OFF_ICON: Record<string, keyof typeof Ionicons.glyphMap> = { mudo: 'mic-off', 'silenciado por um moderador': 'mic-off', 'silenciado para você': 'volume-off' }

/** Abre a câmera em tela cheia. */
function FullscreenButton({ name, onPress }: { name: string; onPress: () => void }) {
  return (
    <View style={styles.full}>
      <IconButton icon="expand" label={`Câmera de ${name} em tela cheia`} onMedia onPress={onPress} />
    </View>
  )
}

/** "Ao vivo" de quem transmite a tela; com onWatch vira o botão Assistir. */
function LiveBadge({ name, onWatch }: { name: string; onWatch?: () => void }) {
  if (!onWatch) return <Text style={[styles.live, styles.corner]}>● Ao vivo</Text>
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Assistir à tela de ${name}`} onPress={onWatch} style={[styles.watch, styles.corner]}>
      <Text style={styles.watchText}>● Ao vivo · Assistir</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  tile: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.md, overflow: 'hidden', backgroundColor: colors.bgSurface, borderRadius: 16 },
  compact: { minHeight: 120 },
  video: { ...StyleSheet.absoluteFill, backgroundColor: '#000' },
  ring: { ...StyleSheet.absoluteFill, borderRadius: 16, borderWidth: 3, borderColor: colors.green },
  nameBadge: { position: 'absolute', left: spacing.sm, bottom: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, maxWidth: '70%', paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.md, backgroundColor: 'rgba(0,0,0,0.55)' },
  name: { color: colors.white, fontSize: fontSize.sm, fontWeight: '600', flexShrink: 1 },
  bot: { color: colors.white, fontSize: 10, fontWeight: '700', paddingHorizontal: 4, borderRadius: radius.sm, backgroundColor: colors.brand, overflow: 'hidden' },
  full: { position: 'absolute', right: spacing.xs, bottom: spacing.xs, borderRadius: radius.md, backgroundColor: 'rgba(0,0,0,0.55)' },
  corner: { position: 'absolute', right: spacing.sm, top: spacing.sm },
  live: { color: colors.white, fontSize: fontSize.xs, fontWeight: '700', paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.md, backgroundColor: colors.red, overflow: 'hidden' },
  watch: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.red },
  watchText: { color: colors.white, fontSize: fontSize.xs, fontWeight: '700' }
})
