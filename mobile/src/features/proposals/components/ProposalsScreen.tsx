import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import { KeyboardScreen } from '../../../shared/ui/KeyboardScreen'
import { PathIcon } from '../../../shared/ui/PathIcon'
import { DIAMOND_PATHS } from '../../../shared/ui/icons/hubIcons'
import type { BoardTab as TabId } from '../lib/archive'
import { ArchivedTab } from './ArchivedTab'
import { BoardMenu } from './BoardMenu'
import { BoardTab } from './BoardTab'

const TABS: { id: TabId; label: string }[] = [
  { id: 'board', label: 'Quadro' },
  { id: 'archived', label: 'Arquivadas' }
]

interface ProposalsScreenProps {
  /** Aba ao abrir (?aba=arquivadas). */
  initialTab?: TabId
  onBack: () => void
  onOpen: (id: string) => void
  onCreate: () => void
  onOpenChangelog: () => void
}

/** Propostas da comunidade: o quadro (votar, criar e acompanhar) e as arquivadas. */
export function ProposalsScreen({ initialTab = 'board', onBack, onOpen, onCreate, onOpenChangelog }: ProposalsScreenProps) {
  const [tab, setTab] = useState<TabId>(initialTab)
  const [showRejected, setShowRejected] = useState(false)
  return (
    <KeyboardScreen style={styles.screen}>
      <View style={styles.header}>
        <IconButton icon="arrow-back" label="Voltar" onPress={onBack} />
        <PathIcon paths={DIAMOND_PATHS} color={colors.textBrand} size={22} />
        <Text accessibilityRole="header" numberOfLines={1} style={styles.title}>
          Propostas
        </Text>
        {tab === 'board' ? <BoardMenu showRejected={showRejected} onToggleRejected={() => setShowRejected((v) => !v)} onOpenChangelog={onOpenChangelog} /> : null}
      </View>
      <View accessibilityRole="tablist" accessibilityLabel="Propostas" style={styles.tabs}>
        {TABS.map((t) => (
          <Pressable key={t.id} accessibilityRole="tab" accessibilityLabel={t.label} accessibilityState={{ selected: t.id === tab }} onPress={() => setTab(t.id)} style={[styles.tab, t.id === tab && styles.tabOn]}>
            <Text style={[styles.label, t.id === tab && styles.labelOn]}>{t.label}</Text>
          </Pressable>
        ))}
      </View>
      {tab === 'archived' ? <ArchivedTab onOpen={onOpen} /> : <BoardTab showRejected={showRejected} onOpen={onOpen} onCreate={onCreate} />}
    </KeyboardScreen>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, gap: spacing.md, backgroundColor: colors.bgPrimary },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm },
  title: { flex: 1, color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  tabs: { flexDirection: 'row', gap: spacing.xs, marginHorizontal: spacing.lg, padding: 4, borderRadius: radius.md, backgroundColor: colors.bgTertiary },
  tab: { flex: 1, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  tabOn: { backgroundColor: colors.bgAccent },
  label: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '600' },
  labelOn: { color: colors.textStrong }
})
