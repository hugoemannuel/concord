import { useCallback, useEffect, useState } from 'react'
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native'
import { usePullToRefresh } from '../../../shared/hooks/usePullToRefresh'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import { NameVoteCard } from '../../namevote/components/NameVoteCard'
import { LoadFailed } from '../../../shared/ui/LoadFailed'
import { fetchChangelog, type ChangelogRelease } from '../api/changelog'
import { useScrollToCurrent } from '../hooks/useScrollToCurrent'
import { buildDate } from '../lib/buildDate'
import { releaseOfBuild } from '../lib/releaseGate'
import { buildTimeline } from '../lib/timeline'
import { QuietRow, ReleaseCard } from './ReleaseCard'

type Load = { status: 'loading' } | { status: 'failed' } | { status: 'ready'; releases: ChangelogRelease[] }

function Timeline({ releases, onCurrentAt }: { releases: ChangelogRelease[]; onCurrentAt: (y: number) => void }) {
  if (releases.length === 0) return <Text style={styles.empty}>Nenhuma versão publicada ainda.</Text>
  return buildTimeline(releases, releaseOfBuild(releases, buildDate())).map((item) =>
    item.kind === 'quiet' ? (
      <QuietRow key={item.versions[0]} versions={item.versions} />
    ) : (
      <ReleaseCard key={item.release.version} release={item.release} current={item.current} onLayout={item.current ? onCurrentAt : undefined} />
    )
  )
}

/** "Novidades": o que mudou em cada versão da Salinha, com "Você está aqui" na deste app. */
export function ChangelogScreen({ onBack }: { onBack: () => void }) {
  const [state, setState] = useState<Load>({ status: 'loading' })
  const scroll = useScrollToCurrent()

  const load = useCallback(() => {
    setState({ status: 'loading' })
    fetchChangelog()
      .then((releases) => setState({ status: 'ready', releases }))
      .catch(() => setState({ status: 'failed' }))
  }, [])
  useEffect(load, [load])
  // Puxar mantém a lista na tela; se falhar, sai só o aviso.
  const refreshControl = usePullToRefresh(async () => setState({ status: 'ready', releases: await fetchChangelog() }))

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <IconButton icon="arrow-back" label="Voltar" onPress={onBack} />
        <Text accessibilityRole="header" style={styles.title}>
          Novidades
        </Text>
      </View>
      <ScrollView ref={scroll.ref} testID="novidades" refreshControl={refreshControl} contentContainerStyle={styles.content} onContentSizeChange={scroll.onContentReady}>
        <NameVoteCard />
        {state.status === 'loading' ? <ActivityIndicator testID="changelog-loading" accessibilityLabel="Carregando" color={colors.brand} /> : null}
        {state.status === 'failed' ? <LoadFailed text="Não foi possível carregar as novidades." onRetry={load} /> : null}
        {state.status === 'ready' ? <Timeline releases={state.releases} onCurrentAt={scroll.onCurrentAt} /> : null}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm },
  title: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  content: { gap: spacing.md, padding: spacing.lg },
  empty: { color: colors.textMuted, fontSize: fontSize.sm }
})
