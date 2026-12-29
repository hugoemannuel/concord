import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import { Card, toneColor, type Tone } from './Blocks'

export interface Fact {
  label: string
  value: string
  tone?: Tone
}

interface FactCardProps {
  title: string
  /** Embaixo do título, em letra menor. */
  detail?: string
  /** Selos, na linha de baixo do título. */
  tags?: ReactNode
  facts: readonly Fact[]
  onPress?: () => void
  children?: ReactNode
}

/** Uma linha de tabela do computador em formato de cartão: o nome e, embaixo, cada coluna com o seu rótulo. */
export function FactCard({ title, detail, tags, facts, onPress, children }: FactCardProps) {
  return (
    <Card label={title} onPress={onPress}>
      <Text style={styles.title}>{title}</Text>
      {detail ? <Text style={styles.detail}>{detail}</Text> : null}
      {tags}
      <View style={styles.facts}>
        {facts.map((f) => (
          <View key={f.label} style={styles.fact}>
            <Text style={styles.label}>{f.label}</Text>
            <Text style={[styles.value, f.tone && f.tone !== 'neutral' ? { color: toneColor(f.tone) } : null]}>{f.value}</Text>
          </View>
        ))}
      </View>
      {children}
    </Card>
  )
}

/** Nome de um lado, valor do outro. */
export function ValueList({ rows }: { rows: readonly Fact[] }) {
  return (
    <View style={styles.list}>
      {rows.map((r, i) => (
        <View key={`${r.label}-${i}`} style={styles.row}>
          <Text style={styles.name}>{r.label}</Text>
          <Text style={[styles.value, r.tone && r.tone !== 'neutral' ? { color: toneColor(r.tone) } : null]}>{r.value}</Text>
        </View>
      ))}
    </View>
  )
}

/** A parte, desenhada. Só reforça o número ao lado, que é o que o leitor de tela lê. */
export function ShareBar({ share }: { share: number }) {
  return (
    <View importantForAccessibility="no-hide-descendants" style={styles.track}>
      <View style={[styles.fill, { width: `${Math.min(Math.max(share, 0), 100)}%` }]} />
    </View>
  )
}

const styles = StyleSheet.create({
  title: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  detail: { color: colors.textMuted, fontSize: fontSize.xs },
  facts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.md, rowGap: spacing.sm },
  fact: { flexGrow: 1, flexBasis: 96, gap: 2 },
  label: { color: colors.textMuted, fontSize: fontSize.xs },
  value: { color: colors.textNormal, fontSize: fontSize.sm, fontVariant: ['tabular-nums'] },
  list: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  name: { flex: 1, color: colors.textNormal, fontSize: fontSize.sm },
  track: { height: 6, borderRadius: radius.pill, overflow: 'hidden', backgroundColor: colors.bgAccent },
  fill: { height: 6, borderRadius: radius.pill, backgroundColor: colors.brand }
})
