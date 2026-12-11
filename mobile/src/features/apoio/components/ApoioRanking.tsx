import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { HIDDEN_PERSON_NAME } from '../../rankprivacy/lib/rankPrivacy'
import type { ApoioRankEntry, ApoioView } from '../api/apoio'
import { deadlineLabel, formatBRL, positionLabel } from '../lib/apoio'

/** Fechada, quem apoiou e ficou fora do top 10 não tem posição: é agradecido. */
function myLabel(view: ApoioView): string {
  if (view.closed && view.my_position === 0 && view.my_total_cents > 0) {
    return 'Obrigado por ter apoiado a Salinha: sem gente assim, ela não existiria.'
  }
  return positionLabel(view.my_position)
}

function MyLine({ view }: { view: ApoioView }) {
  return (
    <View style={styles.mine}>
      <Text style={styles.mineLabel}>{myLabel(view)}</Text>
      {view.my_total_cents > 0 ? <Text style={styles.muted}>Seu apoio até agora: {formatBRL(view.my_total_cents)}</Text> : null}
    </View>
  )
}

/** Uma linha do top 10; a Pessoa oculta fica só com a posição. */
function Row({ e }: { e: ApoioRankEntry }) {
  const name = e.hidden ? HIDDEN_PERSON_NAME : e.display_name || e.username
  return (
    <View accessible accessibilityLabel={`${e.position}º, ${name}`} style={styles.row}>
      <Text style={styles.position}>{e.position}</Text>
      {e.hidden ? (
        <View style={styles.hiddenAvatar}>
          <Ionicons name="eye-off-outline" size={14} color={colors.textMuted} />
        </View>
      ) : (
        <Avatar name={name} uri={e.avatar_url || null} size={28} />
      )}
      <Text style={[styles.name, e.hidden && styles.hiddenName]} numberOfLines={1}>
        {name}
      </Text>
    </View>
  )
}

/** O top 10 (só nomes e posições) e a linha de quem vê, com a própria soma. */
export function ApoioRanking({ view }: { view: ApoioView }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.heading}>
        Top 10 · ganham a badge Coração da Salinha
      </Text>
      {view.closed ? <Text style={styles.normal}>A campanha fechou. Estes são os 10 que ganharam a badge Coração da Salinha.</Text> : null}
      {view.top.map((e) => (
        <Row key={e.position} e={e} />
      ))}
      <MyLine view={view} />
      {view.open && view.ends_at ? (
        <Text style={styles.small}>Fecha em {deadlineLabel(view.ends_at)}. Quem estiver no top 10 nessa hora ganha a badge para sempre.</Text>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm, borderTopWidth: 1, borderTopColor: colors.borderSubtle, paddingTop: spacing.lg },
  heading: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '600', letterSpacing: 0.5, textTransform: 'uppercase' },
  normal: { color: colors.textNormal, fontSize: fontSize.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.sm, paddingVertical: 6 },
  position: { width: 24, textAlign: 'right', color: colors.yellow, fontSize: fontSize.sm, fontWeight: '700' },
  name: { flex: 1, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '500' },
  hiddenName: { color: colors.textSecondary, fontStyle: 'italic' },
  hiddenAvatar: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bgAccent },
  mine: { gap: spacing.xs, borderRadius: radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(240,178,50,0.5)', backgroundColor: 'rgba(240,178,50,0.1)', paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  mineLabel: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  muted: { color: colors.textMuted, fontSize: fontSize.sm },
  small: { color: colors.textMuted, fontSize: fontSize.xs }
})
