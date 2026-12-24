import { Ionicons } from '@expo/vector-icons'
import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { InviteCounts } from '../../servers/components/invite/InviteCounts'
import type { ServerArt, ServerCard, ServerGame, ServerTrait } from '../api/serverProfile'
import { createdLabel } from '../lib/serverCardText'
import { ArtView } from './ArtView'
import { ServerTagPreview } from './ServerTagChip'

const NO_ART: ServerArt = { preset: '', image: '' }

function CardShell({ art, icon, children }: { art: ServerArt; icon: ReactNode; children: ReactNode }) {
  return (
    <View style={styles.card}>
      <ArtView art={art} style={styles.banner} />
      <View style={styles.icon}>{icon}</View>
      <View style={styles.body}>{children}</View>
    </View>
  )
}

function Traits({ traits }: { traits: ServerTrait[] }) {
  if (traits.length === 0) return null
  return (
    <View accessibilityLabel="Traços do servidor" style={styles.traits}>
      {traits.map((trait, i) => (
        <Text key={i} numberOfLines={1} style={styles.trait}>
          {trait.emoji ? `${trait.emoji} ` : ''}
          {trait.text}
        </Text>
      ))}
    </View>
  )
}

function Games({ games }: { games: ServerGame[] }) {
  if (games.length === 0) return null
  return (
    <View accessibilityLabel="Jogos em destaque" style={styles.games}>
      {games.map((game) => (
        <View key={game.name} style={styles.game}>
          <Ionicons name="game-controller-outline" size={18} color={colors.textMuted} />
          <Text numberOfLines={1} style={styles.gameName}>
            {game.name}
          </Text>
        </View>
      ))}
    </View>
  )
}

/** Perfil privado: só isso, para quem está fora e não tem convite. */
export function LockedServerCard() {
  return (
    <CardShell
      art={NO_ART}
      icon={
        <View style={styles.lock}>
          <Ionicons name="lock-closed" size={26} color={colors.textStrong} />
        </View>
      }
    >
      <Text accessibilityRole="header" style={styles.name}>
        Servidor privado
      </Text>
      <Text style={styles.text}>Este servidor limitou quem pode ver o perfil dele.</Text>
    </CardShell>
  )
}

/** O cartão do servidor, como aparece para os outros (tag, menu do servidor, prévia). */
export function ServerCardView({ card }: { card: ServerCard }) {
  if (card.locked || !card.profile) return <LockedServerCard />
  const { profile, name = '?' } = card
  const created = createdLabel(card.created_at)
  return (
    <CardShell art={profile.banner} icon={<Avatar name={name} uri={card.icon_url} size={64} square />}>
      <View style={styles.nameLine}>
        <Text accessibilityRole="header" style={styles.name}>
          {name}
        </Text>
        {profile.tag ? <ServerTagPreview tag={profile.tag} /> : null}
      </View>
      <InviteCounts preview={card} />
      {created ? <Text style={styles.small}>{created}</Text> : null}
      {profile.description ? <Text style={styles.description}>{profile.description}</Text> : null}
      <Traits traits={profile.traits} />
      <Games games={profile.games} />
    </CardShell>
  )
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface, overflow: 'hidden' },
  banner: { height: 96 },
  icon: { alignSelf: 'flex-start', marginTop: -36, marginLeft: spacing.lg, padding: 4, borderRadius: radius.lg + 4, backgroundColor: colors.bgSurface },
  lock: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center', borderRadius: radius.lg, backgroundColor: colors.bgAccent },
  body: { gap: spacing.sm, padding: spacing.lg, paddingTop: spacing.sm },
  nameLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  name: { flexShrink: 1, color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  text: { color: colors.textSecondary, fontSize: fontSize.sm },
  small: { color: colors.textMuted, fontSize: fontSize.xs },
  description: { color: colors.textNormal, fontSize: fontSize.sm },
  traits: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  trait: { maxWidth: '100%', paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.bgAccent, color: colors.textNormal, fontSize: fontSize.xs },
  games: { gap: spacing.xs },
  game: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  gameName: { flex: 1, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '500' }
})
