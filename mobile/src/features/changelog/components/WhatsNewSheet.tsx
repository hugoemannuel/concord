import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { WhatsNewGroup } from '../lib/whatsNew'
import { BulletList } from './BulletList'

interface WhatsNewSheetProps {
  groups: WhatsNewGroup[]
  onClose: () => void
  onSeeAll: () => void
}

/** Aparece uma vez depois de atualizar, com as notas marcadas como destaque desde a última versão vista (ADR 0066). */
export function WhatsNewSheet({ groups, onClose, onSeeAll }: WhatsNewSheetProps) {
  return (
    <ModalSheet title="Novidades da Salinha" onClose={onClose}>
      {groups.map((group) => (
        <View key={group.version} style={styles.group}>
          <Text accessibilityRole="header" style={styles.version}>
            v{group.version}
          </Text>
          <BulletList items={group.features} />
          {group.fixes.length > 0 ? <Text style={styles.label}>Correções</Text> : null}
          <BulletList items={group.fixes} />
        </View>
      ))}
      <View style={styles.actions}>
        <Button title="Entendi" onPress={onClose} />
        <Button title="Ver todas as novidades" variant="secondary" onPress={onSeeAll} />
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  group: { gap: spacing.xs },
  version: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  label: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '600', marginTop: spacing.xs },
  actions: { gap: spacing.sm }
})
