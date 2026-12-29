import { Ionicons } from '@expo/vector-icons'
import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing, veil } from '../../../shared/theme/tokens'
import type { LevelProgress } from '../api/levels'
import { useVoiceXpView } from '../hooks/useVoiceXpView'
import {
  CHAT_XP_HOW,
  VOICE_XP_GROUP_NOTE,
  VOICE_XP_HOW,
  VOICE_XP_LISTENER_NOTE,
  VOICE_XP_PARTIAL_MINUTE,
  VOICE_XP_STOPS,
  type VoiceXpView
} from '../lib/voiceXpExplain'
import type { XpPauseReason } from '../lib/xpPause'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      {children}
    </View>
  )
}

/** Ganhando agora (e quanto) ou pausado (por quê e como voltar). */
function Status({ status }: { status: VoiceXpView['status'] }) {
  return (
    <View style={styles.status}>
      <Ionicons name={status.paused ? 'pause' : 'flash'} size={16} color={status.paused ? colors.textWarning : colors.textBrand} />
      <View style={styles.statusText}>
        <Text style={styles.strong}>{status.text}</Text>
        {status.hint ? <Text style={styles.small}>{status.hint}</Text> : null}
      </View>
    </View>
  )
}

function ValueRow({ label, value, current = false }: { label: string; value: string; current?: boolean }) {
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} accessibilityState={{ selected: current }} style={[styles.row, current && styles.current]}>
      <Text style={[styles.text, styles.label]}>{label}</Text>
      <Text style={styles.strong}>{value}</Text>
    </View>
  )
}

/** Como funciona o XP de voz e o que está acontecendo com o seu agora (o cartão da barra de XP do desktop). */
export function VoiceXpExplain({ me, pauseReason }: { me: LevelProgress; pauseReason: XpPauseReason | null }) {
  const view = useVoiceXpView(me, pauseReason)
  return (
    <>
      <Status status={view.status} />
      <View>
        <Text style={styles.text}>{view.remaining}</Text>
        <Text style={styles.small}>{view.voiceTime}</Text>
      </View>
      <Section title="Como ganhar">
        <Text style={styles.text}>{VOICE_XP_HOW}</Text>
        <Text style={styles.text}>{CHAT_XP_HOW}</Text>
      </Section>
      <Section title="O que aumenta agora">
        {view.bonuses.map((b) => (
          <ValueRow key={b.label} {...b} />
        ))}
        {view.total ? <ValueRow label="Tudo junto" value={view.total} /> : null}
        <Text style={styles.small}>{view.nextBonus ?? 'É o maior bônus por pessoas na call.'}</Text>
      </Section>
      <Section title="O que faz parar">
        {VOICE_XP_STOPS.map((text) => (
          <Text key={text} style={styles.text}>
            {`• ${text}`}
          </Text>
        ))}
        <Text style={styles.small}>{VOICE_XP_PARTIAL_MINUTE}</Text>
      </Section>
      <Section title="Bônus por pessoas na call">
        {view.groupTable.map((row) => (
          <ValueRow key={row.people} label={row.people} value={row.value} current={row.current} />
        ))}
        <Text style={styles.small}>{VOICE_XP_GROUP_NOTE}</Text>
      </Section>
      <Section title="Mais detalhes">
        <Text style={styles.small}>{VOICE_XP_LISTENER_NOTE}</Text>
        <Text style={styles.small}>{view.levelCost}</Text>
      </Section>
    </>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.xs },
  title: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '600', textTransform: 'uppercase' },
  text: { color: colors.textNormal, fontSize: fontSize.sm },
  strong: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  small: { color: colors.textMuted, fontSize: fontSize.xs },
  status: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, backgroundColor: veil(0.06) },
  statusText: { flex: 1, gap: 2 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md, paddingHorizontal: spacing.xs, paddingVertical: 2, borderRadius: radius.sm },
  current: { backgroundColor: veil(0.1) },
  label: { flexShrink: 1 }
})
