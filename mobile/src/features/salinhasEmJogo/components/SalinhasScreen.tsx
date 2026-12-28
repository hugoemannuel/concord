import { useState } from 'react'
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { IconButton } from '../../../shared/ui/IconButton'
import { LoadFailed } from '../../../shared/ui/LoadFailed'
import { useServersStore } from '../../servers/store/serversStore'
import type { MatchTab, MatchView } from '../api/salinhas'
import { useMatchActions } from '../hooks/useMatchActions'
import { useSalinhasList } from '../hooks/useSalinhasList'
import { useViewer } from '../hooks/useViewer'
import { useSalinhasStore } from '../store/salinhasStore'
import { MatchCard } from './MatchCard'
import { PUBLISHED_TEXT } from './PublishMatchHost'
import { PublishSheet } from './PublishSheet'

const TABS: { id: MatchTab; label: string }[] = [
  { id: 'vagas', label: 'Vagas' },
  { id: 'duelo', label: 'Duelos' },
  { id: 'mine', label: 'Minhas' }
]

const EMPTY: Record<MatchTab, string> = {
  vagas: 'Nenhuma vaga aberta agora. Que tal publicar a sua?',
  duelo: 'Nenhum desafio no ar. Lance um e veja quem aceita.',
  mine: 'Você ainda não pegou lugar em nenhuma partida.'
}

function Tabs({ tab, onChange }: { tab: MatchTab; onChange: (tab: MatchTab) => void }) {
  return (
    <View accessibilityRole="tablist" style={styles.tabs}>
      {TABS.map((t) => {
        const selected = t.id === tab
        return (
          <Pressable key={t.id} accessibilityRole="tab" accessibilityLabel={t.label} accessibilityState={{ selected }} onPress={() => onChange(t.id)} style={[styles.tab, selected && styles.tabOn]}>
            <Text style={[styles.tabText, selected && styles.tabTextOn]}>{t.label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

/** O texto do topo e, se a carga falhou, o aviso; a lista que já tinha chegado continua embaixo. */
function Intro({ failed, onRetry }: { failed: boolean; onRetry: () => void }) {
  return (
    <View style={styles.introBox}>
      <Text style={styles.intro}>Complete o time com gente de outros servidores ou desafie uma salinha inteira.</Text>
      {failed ? <LoadFailed text="Não deu para carregar as partidas." onRetry={onRetry} /> : null}
    </View>
  )
}

/** Painel do Salinhas em Jogo (canvas, tela 5: celular). */
export function SalinhasScreen({ onBack, onOpenMatch }: { onBack: () => void; onOpenMatch: (id: string) => void }) {
  const [tab, setTab] = useState<MatchTab>('vagas')
  const [publishing, setPublishing] = useState(false)
  const { list, failed, refreshing, refresh } = useSalinhasList(tab)
  const viewer = useViewer()
  const actions = useMatchActions()
  const servers = useServersStore((s) => s.servers)
  // A partida nova aparece na aba dela.
  const published = (match: MatchView): void => {
    setPublishing(false)
    setTab(match.kind)
    void useSalinhasStore.getState().load(match.kind).catch(() => {})
    showToast(PUBLISHED_TEXT)
  }
  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <IconButton icon="arrow-back" label="Voltar" onPress={onBack} />
        <Text accessibilityRole="header" style={styles.title}>
          Salinhas em Jogo
        </Text>
      </View>
      <Tabs tab={tab} onChange={setTab} />
      <FlatList
        data={list ?? []}
        keyExtractor={(m) => m.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.brand} colors={[colors.brand]} progressBackgroundColor={colors.bgSurface} />}
        ListHeaderComponent={<Intro failed={failed} onRetry={() => void refresh()} />}
        ListEmptyComponent={failed ? undefined : <Text style={styles.empty}>{list ? EMPTY[tab] : 'Carregando…'}</Text>}
        renderItem={({ item }) => <MatchCard match={item} viewer={viewer} actions={actions} onOpen={() => onOpenMatch(item.id)} />}
      />
      {servers.length > 0 ? (
        <View style={styles.footer}>
          <Button title="Publicar partida" variant="contrast" onPress={() => setPublishing(true)} />
        </View>
      ) : null}
      {publishing ? <PublishSheet servers={servers} onClose={() => setPublishing(false)} onPublished={published} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm },
  title: { flex: 1, color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  tabs: { flexDirection: 'row', gap: spacing.xs, marginHorizontal: spacing.lg, padding: 4, borderRadius: radius.md, backgroundColor: colors.bgTertiary },
  tab: { flex: 1, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  tabOn: { backgroundColor: colors.bgAccent },
  tabText: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '600' },
  tabTextOn: { color: colors.textStrong },
  list: { gap: spacing.md, padding: spacing.lg },
  introBox: { gap: spacing.md },
  intro: { color: colors.textMuted, fontSize: fontSize.sm },
  empty: { padding: spacing.xl, textAlign: 'center', color: colors.textMuted, fontSize: fontSize.sm },
  footer: { padding: spacing.md, borderTopWidth: 1, borderTopColor: colors.borderSubtle }
})
