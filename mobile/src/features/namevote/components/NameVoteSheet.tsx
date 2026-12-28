import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { NameVoteView } from '../api/nameVote'
import { countLabel, formatDeadlineLong, formatDeadlineShort, type SortMode } from '../lib/nameVote'
import { useNameVoteStore } from '../store/nameVoteStore'
import { NameVoteList } from './NameVoteList'
import { StatusPill } from './StatusPill'
import { SuggestNameField } from './SuggestNameField'

const SORTS: { mode: SortMode; label: string }[] = [
  { mode: 'top', label: 'Mais votados' },
  { mode: 'new', label: 'Mais novos' }
]

function SortToggle() {
  const { sort, setSort } = useNameVoteStore()
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Ordenar nomes" style={styles.sorts}>
      {SORTS.map(({ mode, label }) => (
        <Pressable key={mode} accessibilityRole="radio" accessibilityState={{ checked: sort === mode }} hitSlop={6} onPress={() => setSort(mode)} style={[styles.sort, sort === mode && styles.sortOn]}>
          <Text style={[styles.sortText, sort === mode && styles.sortTextOn]}>{label}</Text>
        </Pressable>
      ))}
    </View>
  )
}

function Footer({ view, onClose }: { view: NameVoteView; onClose: () => void }) {
  const done = view.closed || view.my_vote !== null
  const note = view.my_vote ? `Você pode trocar o voto até ${formatDeadlineShort(view.ends_at)}.` : 'Dá para voltar aqui pelas Novidades.'
  return (
    <View style={styles.footer}>
      <Button title={done ? 'Pronto' : 'Votar depois'} variant="secondary" onPress={onClose} />
      {view.closed ? null : <Text style={styles.note}>{note}</Text>}
    </View>
  )
}

/** A janela da votação do novo nome: sugerir, votar e ver quem está na frente. */
export function NameVoteSheet({ view, onClose }: { view: NameVoteView; onClose: () => void }) {
  return (
    <ModalSheet title="Qual vai ser o novo nome da Salinha?" onClose={onClose}>
      <StatusPill closed={view.closed} text={view.closed ? 'Votação encerrada' : `Votação aberta até ${formatDeadlineLong(view.ends_at)}`} />
      <Text style={styles.text}>
        Vamos lançar a Salinha oficialmente! Como já existe outro app com esse nome, estamos chamando todo mundo para ajudar a escolher o novo. Vote no que você mais curtir ou sugira o seu: toda sugestão entra na lista para todo mundo votar.
      </Text>
      {view.closed ? null : <SuggestNameField />}
      <View style={styles.head}>
        <Text style={styles.count}>{countLabel(view)}</Text>
        <SortToggle />
      </View>
      <NameVoteList view={view} />
      <Footer view={view} onClose={onClose} />
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  text: { color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 20 },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  count: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '600' },
  sorts: { flexDirection: 'row', padding: 2, borderRadius: radius.md, backgroundColor: colors.bgInput },
  sort: { minHeight: 32, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.sm },
  sortOn: { backgroundColor: colors.bgAccent },
  sortText: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '600' },
  sortTextOn: { color: colors.textStrong },
  footer: { gap: spacing.sm },
  note: { color: colors.textMuted, fontSize: fontSize.xs, textAlign: 'center' }
})
