import { Ionicons } from '@expo/vector-icons'
import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import { roleColorCss } from '../../../servers/lib/permissions'
import { OWNER_COLOR, type CardInfo } from '../../lib/cardInfo'
import type { CardLook } from '../../lib/cardLook'
import { LiveBadge } from '../live/LiveBadge'

function Section({ title, look, children }: { title: string; look: CardLook; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={[styles.title, { color: look.mutedColor }]}>{title.toUpperCase()}</Text>
      {children}
    </View>
  )
}

function Chip({ name, color, look }: { name: string; color: string; look: CardLook }) {
  return (
    <View style={[styles.chip, { backgroundColor: `${look.textColor}12` }]}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={[styles.chipText, { color }]} numberOfLines={1}>
        {name}
      </Text>
    </View>
  )
}

function Roles({ info, look }: { info: CardInfo; look: CardLook }) {
  if (!info.isOwner && info.roles.length === 0) return null
  return (
    <Section title={info.roles.length > 1 ? 'Cargos' : 'Cargo'} look={look}>
      <View style={styles.chips}>
        {info.isOwner ? (
          <View accessible accessibilityLabel="Dono do servidor" style={styles.crown}>
            <Ionicons name="ribbon" size={16} color={OWNER_COLOR} />
          </View>
        ) : null}
        {info.roles.map((r) => (
          <Chip key={r.id} name={r.name ?? ''} color={roleColorCss(r.color) ?? look.mutedColor} look={look} />
        ))}
      </View>
    </Section>
  )
}

function Since({ info, look }: { info: CardInfo; look: CardLook }) {
  if (!info.salinhaSince && !info.serverSince) return null
  const line = (date: string, where: string) => (
    <Text style={[styles.text, { color: look.textColor }]}>
      {date} <Text style={{ color: look.mutedColor }}>· {where}</Text>
    </Text>
  )
  return (
    <Section title="Membro desde" look={look}>
      {info.salinhaSince ? line(info.salinhaSince, 'na Salinha') : null}
      {info.serverSince ? line(info.serverSince, 'neste servidor') : null}
    </Section>
  )
}

export interface CardVoiceInfo {
  /** Nome do canal de voz. */
  name: string
  /** Transmitindo agora. */
  live: boolean
}

function Voice({ voice, look }: { voice: CardVoiceInfo; look: CardLook }) {
  return (
    <Section title="Em call" look={look}>
      <View style={styles.voice}>
        <Ionicons name="volume-high" size={14} color={colors.green} />
        <Text style={[styles.text, styles.voiceName, { color: look.textColor }]} numberOfLines={1}>
          {voice.name}
        </Text>
        {voice.live ? <LiveBadge /> : null}
      </View>
    </Section>
  )
}

/** A caixa do cartão (o CardInfo do desktop): cargos (com a coroa do dono), nível de voz, desde quando e em que call. */
export function CardInfoBox({ info, look, voice }: { info: CardInfo; look: CardLook; voice?: CardVoiceInfo | null }) {
  return (
    <View testID="card-info" style={[styles.box, { backgroundColor: `${look.textColor}0f` }]}>
      <Roles info={info} look={look} />
      {info.tier && info.level !== null ? (
        <Section title="Nível de voz" look={look}>
          <Text style={[styles.text, { color: look.textColor }]}>
            Nível {info.level} · <Text style={{ color: info.tier.color, fontWeight: '700' }}>Faixa {info.tier.name}</Text>
          </Text>
        </Section>
      ) : null}
      <Since info={info} look={look} />
      {voice ? <Voice voice={voice} look={look} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: spacing.md, padding: spacing.md, borderRadius: radius.lg },
  section: { gap: 4 },
  title: { fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  text: { fontSize: fontSize.xs, lineHeight: 18 },
  voice: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  voiceName: { flexShrink: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  crown: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: 200, paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radius.pill },
  dot: { width: 10, height: 10, borderRadius: 5 },
  chipText: { flexShrink: 1, fontSize: fontSize.xs, fontWeight: '700' }
})
