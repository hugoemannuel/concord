import { useState } from 'react'
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import type { Badge } from '../api/badges'
import { badgeLabel, selectedBadge, visibleBadges } from '../lib/badges'
import { HIDDEN_BADGES_HINT, hiddenBadgesTitle } from '../lib/hiddenBadges'
import { useBadgeStore, type BadgesModalTarget } from '../store/badgeStore'
import { BadgeDetail } from './BadgeDetail'
import { BadgeIcon } from './BadgeIcon'

function ModalBody({ target, onClose }: { target: BadgesModalTarget; onClose: () => void }) {
  const entry = useBadgeStore((s) => s.byUser[target.userId])
  const [picked, setPicked] = useState<{ target: BadgesModalTarget; category: string } | null>(null)
  const visible = visibleBadges(entry?.badges)
  const current = selectedBadge(visible, target, picked)
  const hidden = hiddenBadgesTitle(entry?.hiddenRemaining)
  const self = entry?.badges.some((b) => b.value !== undefined) ?? false
  return (
    <>
      <View style={styles.header}>
        <Text style={styles.heading}>Badges de {target.name}</Text>
        <IconButton icon="close" label="Fechar" onPress={onClose} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {visible.length === 0 ? <Text style={styles.empty}>Nenhum badge ainda.</Text> : null}
        <View style={styles.grid}>
          {visible.map((b) => (
            <Pressable
              key={b.category}
              accessibilityRole="button"
              accessibilityLabel={badgeLabel(b)}
              accessibilityState={{ selected: current?.category === b.category }}
              onPress={() => setPicked({ target, category: b.category })}
              style={[styles.cell, current?.category === b.category && styles.cellOn]}
            >
              <BadgeIcon category={b.category} tier={b.tier} rarity={b.rarity} size={40} value={b.value} />
            </Pressable>
          ))}
        </View>
        {current ? <BadgeDetail badge={current} self={self} ownerName={target.name} /> : null}
        {hidden ? (
          <View style={styles.hidden}>
            <View style={styles.hiddenIcon}>
              <Text style={styles.hiddenMark}>?</Text>
            </View>
            <View style={styles.hiddenTexts}>
              <Text style={styles.hiddenTitle}>{hidden}</Text>
              <Text style={styles.hiddenHint}>{HIDDEN_BADGES_HINT}</Text>
            </View>
          </View>
        ) : null}
      </ScrollView>
    </>
  )
}

/** Modal de badges (folha de baixo): a grade dos conquistados e o detalhe do escolhido, como no desktop. */
export function BadgesModal() {
  const target = useBadgeStore((s) => s.modal)
  const close = useBadgeStore((s) => s.closeModal)
  const { bottom } = useSafeAreaInsets()
  if (!target) return null
  return (
    <Modal visible transparent animationType="slide" onRequestClose={close} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={close} accessibilityLabel="Fechar badges" />
      <View style={[styles.sheet, { paddingBottom: Math.max(spacing.md, bottom) }]}>
        <ModalBody target={target} onClose={close} />
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { maxHeight: '85%', backgroundColor: colors.bgFloating, borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heading: { flex: 1, color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  content: { gap: spacing.lg, paddingBottom: spacing.md },
  empty: { color: colors.textMuted, fontSize: fontSize.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  cell: { width: MIN_TOUCH + 12, height: MIN_TOUCH + 12, alignItems: 'center', justifyContent: 'center', borderRadius: radius.lg, borderWidth: 1, borderColor: 'transparent', backgroundColor: 'rgba(255,255,255,0.05)' },
  cellOn: { borderColor: colors.brand, backgroundColor: 'rgba(88,101,242,0.15)' },
  hidden: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, backgroundColor: 'rgba(255,255,255,0.04)' },
  hiddenIcon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: 'rgba(255,255,255,0.08)' },
  hiddenMark: { color: colors.textMuted, fontSize: fontSize.lg, fontWeight: '800' },
  hiddenTexts: { flex: 1, gap: 2 },
  hiddenTitle: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '700' },
  hiddenHint: { color: colors.textFaint, fontSize: fontSize.xs }
})
