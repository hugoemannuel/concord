import { useEffect, useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ENTRIES_PAGE, fetchCredits, fetchEntries, type CreditsEntry, type CreditsView } from '../api/creditos'
import { entryDate, entryLabel, formatPontos, signedPontos } from '../lib/creditos'

function EntryRow({ entry }: { entry: CreditsEntry }) {
  return (
    <View style={styles.entry}>
      <View style={styles.entryTexts}>
        <Text style={styles.entryLabel} numberOfLines={1}>
          {entryLabel(entry)}
        </Text>
        {entry.message ? <Text style={styles.message}>{entry.message}</Text> : null}
        <Text style={styles.muted}>{entryDate(entry.created_at)}</Text>
      </View>
      <Text style={[styles.amount, entry.amount_cents < 0 ? styles.negative : styles.positive]}>{signedPontos(entry.amount_cents)}</Text>
    </View>
  )
}

/** Saldo e extrato, com "Carregar mais" por páginas. */
function useCredits() {
  const [view, setView] = useState<CreditsView | null>(null)
  const [entries, setEntries] = useState<CreditsEntry[]>([])
  const [done, setDone] = useState(false)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    fetchCredits()
      .then((v) => {
        setView(v)
        setEntries(v.entries)
        setDone(v.entries.length < ENTRIES_PAGE)
      })
      .catch(() => setFailed(true))
  }, [])
  const more = (): void => {
    const last = entries[entries.length - 1]
    if (!last) return
    fetchEntries(last.id)
      .then((next) => {
        setEntries((prev) => [...prev, ...next])
        setDone(next.length < ENTRIES_PAGE)
      })
      .catch(() => setFailed(true))
  }
  return { view, entries, done, failed, more }
}

/** Configurações → Pontos no app: o saldo e o extrato. Compra e presentes, por enquanto, só no computador. */
export function CreditosSection() {
  const { view, entries, done, failed, more } = useCredits()
  if (failed && !view) return <Text style={styles.muted}>Não foi possível carregar os pontos. Tente de novo em instantes.</Text>
  if (!view) return <ActivityIndicator color={colors.textMuted} />
  return (
    <View style={styles.body}>
      <View style={styles.balanceBox}>
        <Text style={styles.muted}>Saldo</Text>
        <Text style={[styles.balance, view.balance_cents < 0 && styles.negative]}>{formatPontos(view.balance_cents)}</Text>
      </View>
      <Text style={styles.muted}>Para comprar pontos ou enviar presentes, use a Salinha no computador.</Text>
      <Text style={styles.heading}>Extrato</Text>
      {entries.length === 0 ? (
        <Text style={styles.muted}>Nada por aqui ainda.</Text>
      ) : (
        <View style={styles.list}>
          {entries.map((e) => (
            <EntryRow key={e.id} entry={e} />
          ))}
        </View>
      )}
      {!done && entries.length > 0 ? <Button title="Carregar mais" variant="secondary" onPress={more} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  body: { gap: spacing.md },
  balanceBox: { gap: spacing.xs, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.bgSurface },
  balance: { color: colors.textStrong, fontSize: 32, fontWeight: '700', fontVariant: ['tabular-nums'] },
  heading: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '600' },
  list: { borderRadius: radius.md, backgroundColor: colors.bgSurface },
  entry: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderSubtle },
  entryTexts: { flex: 1, minWidth: 0 },
  entryLabel: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '500' },
  message: { color: colors.textNormal, fontSize: fontSize.xs },
  muted: { color: colors.textMuted, fontSize: fontSize.sm },
  amount: { fontSize: fontSize.sm, fontWeight: '600', fontVariant: ['tabular-nums'] },
  positive: { color: colors.textPositive },
  negative: { color: colors.textDanger }
})
