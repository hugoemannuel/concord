import type { ReactElement } from 'react'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { usePullToRefresh } from '../../../shared/hooks/usePullToRefresh'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ENTRIES_PAGE, type CreditsEntry } from '../api/creditos'
import { entryDate, entryLabel } from '../lib/creditos'
import { signedPontos } from '../lib/pontos'
import { useCreditosStore } from '../store/creditosStore'
import { passo, StepError } from './passos'

function EntryRow({ entry, first, last }: { entry: CreditsEntry; first: boolean; last: boolean }) {
  return (
    <View style={[styles.entry, first && styles.first, last && styles.last]}>
      <View style={styles.texts}>
        <Text style={styles.label}>{entryLabel(entry)}</Text>
        {entry.message ? <Text style={styles.message}>{entry.message}</Text> : null}
        <Text style={passo.muted}>{entryDate(entry.created_at)}</Text>
      </View>
      <Text style={[styles.amount, entry.amount_cents < 0 && styles.out]}>{signedPontos(entry.amount_cents)}</Text>
    </View>
  )
}

/** "Carregar mais"; a página que não veio avisa e o botão tenta de novo. */
function More() {
  const { entriesDone, loadingMore, moreFailed, loadMore } = useCreditosStore()
  return (
    <View style={styles.more}>
      <StepError text={moreFailed ? 'Não foi possível carregar mais.' : null} />
      {entriesDone ? null : <Button title={moreFailed ? 'Tentar de novo' : 'Carregar mais'} variant="secondary" loading={loadingMore} onPress={() => void loadMore()} />}
    </View>
  )
}

/** Saldo e extrato de novo; quem puxou fica sabendo se não deu. */
async function refresh(): Promise<void> {
  await useCreditosStore.getState().load()
  if (useCreditosStore.getState().failed) throw new Error('pontos')
}

/** O extrato, que rola com o que vem acima dele (`header`): descrição com a data embaixo e o valor à direita. */
export function ExtratoList({ entries, header }: { entries: CreditsEntry[]; header: ReactElement }) {
  const pull = usePullToRefresh(refresh)
  return (
    <FlatList
      testID="extrato"
      data={entries}
      keyExtractor={(e) => String(e.id)}
      renderItem={({ item, index }) => <EntryRow entry={item} first={index === 0} last={index === entries.length - 1} />}
      initialNumToRender={ENTRIES_PAGE}
      ListHeaderComponent={header}
      ListHeaderComponentStyle={styles.header}
      ListEmptyComponent={<Text style={passo.muted}>Nada por aqui ainda.</Text>}
      ListFooterComponent={entries.length > 0 ? <More /> : undefined}
      refreshControl={pull}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.content}
    />
  )
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg },
  header: { marginBottom: spacing.md },
  entry: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, backgroundColor: colors.bgSurface, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderSubtle },
  first: { borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md },
  last: { borderBottomLeftRadius: radius.md, borderBottomRightRadius: radius.md, borderBottomWidth: 0 },
  texts: { flex: 1, minWidth: 0 },
  label: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '500' },
  message: { color: colors.textNormal, fontSize: fontSize.xs },
  amount: { color: colors.textPositive, fontSize: fontSize.sm, fontWeight: '600', fontVariant: ['tabular-nums'] },
  out: { color: colors.textDanger },
  more: { gap: spacing.md, marginTop: spacing.md }
})
