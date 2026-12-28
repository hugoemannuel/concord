import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing, veil } from '../../../shared/theme/tokens'
import { Sheet } from '../../../shared/ui/sheet/Sheet'
import { SheetHeader } from '../../../shared/ui/sheet/SheetHeader'
import type { Badge } from '../api/badges'
import { badgeLabel, selectedBadge, visibleBadges } from '../lib/badges'
import { HIDDEN_BADGES_HINT, hiddenBadgesTitle } from '../lib/hiddenBadges'
import { useBadgeStore, type BadgesModalTarget } from '../store/badgeStore'
import { BadgeDetail } from './BadgeDetail'
import { BadgeIcon } from './BadgeIcon'

function ModalBody({ target }: { target: BadgesModalTarget }) {
  const entry = useBadgeStore((s) => s.byUser[target.userId])
  const [picked, setPicked] = useState<{ target: BadgesModalTarget; category: string } | null>(null)
  const visible = visibleBadges(entry?.badges)
  const current = selectedBadge(visible, target, picked)
  const hidden = hiddenBadgesTitle(entry?.hiddenRemaining)
  const self = entry?.badges.some((b) => b.value !== undefined) ?? false
  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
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
  )
}

/** Modal de badges (folha de baixo): a grade dos conquistados e o detalhe do escolhido, como no desktop. */
export function BadgesModal() {
  const target = useBadgeStore((s) => s.modal)
  const close = useBadgeStore((s) => s.closeModal)
  if (!target) return null
  return (
    <Sheet closeLabel="Fechar badges" onClose={close} header={<SheetHeader title={`Badges de ${target.name}`} onClose={close} />}>
      <ModalBody target={target} />
    </Sheet>
  )
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { gap: spacing.lg, paddingBottom: spacing.md },
  empty: { color: colors.textMuted, fontSize: fontSize.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  cell: { width: MIN_TOUCH + 12, height: MIN_TOUCH + 12, alignItems: 'center', justifyContent: 'center', borderRadius: radius.lg, borderWidth: 1, borderColor: 'transparent', backgroundColor: veil(0.05) },
  cellOn: { borderColor: colors.brand, backgroundColor: 'rgba(88,101,242,0.15)' },
  hidden: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, backgroundColor: veil(0.04) },
  hiddenIcon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: veil(0.08) },
  hiddenMark: { color: colors.textMuted, fontSize: fontSize.lg, fontWeight: '800' },
  hiddenTexts: { flex: 1, gap: 2 },
  hiddenTitle: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '700' },
  hiddenHint: { color: colors.textFaint, fontSize: fontSize.xs }
})
