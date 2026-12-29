import { Ionicons } from '@expo/vector-icons'
import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'

export type Tone = 'neutral' | 'good' | 'warning' | 'danger'

const TONES: Record<Tone, { bg: string; fg: string }> = {
  neutral: { bg: colors.bgAccent, fg: colors.textSecondary },
  good: { bg: 'rgba(94,180,121,0.16)', fg: colors.textPositive },
  warning: { bg: 'rgba(252,181,41,0.16)', fg: colors.textWarning },
  danger: { bg: 'rgba(218,62,68,0.16)', fg: colors.textDanger }
}

export const toneColor = (tone: Tone): string => TONES[tone].fg

/** Selo curto ("Suspensa", "Em aberto"). */
export function Tag({ label, tone = 'neutral' }: { label: string; tone?: Tone }) {
  return (
    <View style={[styles.tag, { backgroundColor: TONES[tone].bg }]}>
      <Text style={[styles.tagText, { color: TONES[tone].fg }]}>{label}</Text>
    </View>
  )
}

/** Selos lado a lado; sem nenhum, nada. */
export function Tags({ items, tone }: { items: readonly string[]; tone?: Tone }) {
  if (items.length === 0) return null
  return (
    <View style={styles.wrap}>
      {items.map((label) => (
        <Tag key={label} label={label} tone={tone} />
      ))}
    </View>
  )
}

interface SectionProps {
  title: string
  hint?: string
  /** Botão ou selo na linha do título. */
  right?: ReactNode
  children?: ReactNode
}

/** Um assunto da tela: título, a explicação e o conteúdo. */
export function Section({ title, hint, right, children }: SectionProps) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>
          {title}
        </Text>
        {right}
      </View>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      {children}
    </View>
  )
}

/** Caixa de um item. Com `onPress`, vira um botão com o nome em `label`. */
export function Card({ label, onPress, children }: { label?: string; onPress?: () => void; children: ReactNode }) {
  if (!onPress) return <View style={styles.card}>{children}</View>
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      {children}
    </Pressable>
  )
}

/** Um campo do detalhe: rótulo em cima, valor embaixo. */
export function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.detail}>
      <Text style={styles.detailLabel}>{label}</Text>
      {typeof children === 'string' ? (
        <Text selectable style={styles.detailValue}>
          {children}
        </Text>
      ) : (
        children
      )}
    </View>
  )
}

interface LinkRowProps {
  title: string
  detail?: string
  left?: ReactNode
  /** Embaixo do texto (selos). */
  extra?: ReactNode
  onPress: () => void
}

/** Linha que leva a outra tela. */
export function LinkRow({ title, detail, left, extra, onPress }: LinkRowProps) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityHint={detail} onPress={onPress} style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
      {left}
      <View style={styles.linkTexts}>
        <Text style={styles.linkTitle}>{title}</Text>
        {detail ? <Text style={styles.linkDetail}>{detail}</Text> : null}
        {extra}
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.interactiveNormal} />
    </Pressable>
  )
}

export interface Tile {
  label: string
  value: string
  hint?: string
  tone?: Tone
}

/** Números grandes em grade: dois por linha no celular, mais no tablet. */
export function TileGrid({ tiles }: { tiles: readonly Tile[] }) {
  return (
    <View style={styles.wrap}>
      {tiles.map((t) => (
        <View key={t.label} accessible accessibilityLabel={[t.label, t.value, t.hint].filter(Boolean).join(', ')} style={styles.tile}>
          <Text style={styles.detailLabel}>{t.label}</Text>
          <Text style={[styles.tileValue, t.tone && t.tone !== 'neutral' ? { color: toneColor(t.tone) } : null]}>{t.value}</Text>
          {t.hint ? <Text style={styles.linkDetail}>{t.hint}</Text> : null}
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tag: { borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3 },
  tagText: { fontSize: fontSize.xs, fontWeight: '700' },
  section: { gap: spacing.md },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  sectionTitle: { flex: 1, color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  hint: { marginTop: -spacing.sm, color: colors.textMuted, fontSize: fontSize.sm },
  card: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  pressed: { opacity: 0.75 },
  detail: { gap: 2 },
  detailLabel: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '600' },
  detailValue: { color: colors.textNormal, fontSize: fontSize.sm },
  link: { minHeight: MIN_TOUCH + 8, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  linkTexts: { flex: 1, minWidth: 0, gap: 2 },
  linkTitle: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  linkDetail: { color: colors.textMuted, fontSize: fontSize.xs },
  tile: { flexGrow: 1, flexBasis: 140, gap: 2, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  tileValue: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' }
})
