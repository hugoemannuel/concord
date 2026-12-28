import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import type { CreditsEntry } from '../api/creditos'
import { entryDate, entryLabel } from '../lib/creditos'
import { signedPontos } from '../lib/pontos'
import { useCreditosStore } from '../store/creditosStore'
import { passo, StepError } from './passos'

function EntryRow({ entry }: { entry: CreditsEntry }) {
  return (
    <View style={styles.entry}>
      <View style={styles.texts}>
        <Text style={styles.label}>{entryLabel(entry)}</Text>
        {entry.message ? <Text style={styles.message}>{entry.message}</Text> : null}
        <Text style={passo.muted}>{entryDate(entry.created_at)}</Text>
      </View>
      <Text style={[styles.amount, entry.amount_cents < 0 && styles.out]}>{signedPontos(entry.amount_cents)}</Text>
    </View>
  )
}

/** Extrato: descrição com a data embaixo e o valor à direita; "Carregar mais" que falha avisa e tenta de novo. */
export function ExtratoList({ entries }: { entries: CreditsEntry[] }) {
  const { entriesDone, loadingMore, moreFailed, loadMore } = useCreditosStore()
  if (entries.length === 0) return <Text style={passo.muted}>Nada por aqui ainda.</Text>
  return (
    <View style={passo.step}>
      <View style={styles.list}>
        {entries.map((e) => (
          <EntryRow key={e.id} entry={e} />
        ))}
      </View>
      <StepError text={moreFailed ? 'Não foi possível carregar mais.' : null} />
      {entriesDone ? null : <Button title={moreFailed ? 'Tentar de novo' : 'Carregar mais'} variant="secondary" loading={loadingMore} onPress={() => void loadMore()} />}
    </View>
  )
}

const styles = StyleSheet.create({
  list: { borderRadius: radius.md, backgroundColor: colors.bgSurface },
  entry: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderSubtle },
  texts: { flex: 1, minWidth: 0 },
  label: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '500' },
  message: { color: colors.textNormal, fontSize: fontSize.xs },
  amount: { color: colors.textPositive, fontSize: fontSize.sm, fontWeight: '600', fontVariant: ['tabular-nums'] },
  out: { color: colors.textDanger }
})
