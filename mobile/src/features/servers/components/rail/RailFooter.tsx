import { Pressable, StyleSheet, View } from 'react-native'
import { colors, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'
import { PathIcon } from '../../../../shared/ui/PathIcon'
import { DIAMOND_PATHS } from '../../../../shared/ui/icons/hubIcons'
import { ApoioRailButton } from '../../../apoio/components/ApoioRailButton'
import { ProposalsBadge } from '../../../proposals/components/ProposalsBadge'
import { RAIL_ICON } from '../../lib/railRects'

/** Rodapé fixo do trilho: Melhorias (Propostas, Novidades e Rank global) e a campanha de apoio, separadas dos servidores. */
export function RailFooter({ onOpenHub }: { onOpenHub?: () => void }) {
  return (
    <View testID="trilho-rodape" style={styles.footer}>
      <View style={styles.divider} />
      {onOpenHub ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Melhorias" onPress={onOpenHub} style={({ pressed }) => [styles.hub, pressed && styles.pressed]}>
          <PathIcon paths={DIAMOND_PATHS} color={colors.textBrand} size={24} />
          <ProposalsBadge />
        </Pressable>
      ) : null}
      <ApoioRailButton />
    </View>
  )
}

const styles = StyleSheet.create({
  footer: { alignItems: 'center', gap: spacing.sm, paddingBottom: spacing.md },
  divider: { width: 32, height: 2, borderRadius: 1, backgroundColor: colors.borderSubtle },
  hub: { width: RAIL_ICON, height: RAIL_ICON, minHeight: MIN_TOUCH, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bgAccent },
  pressed: { opacity: 0.7, transform: [{ scale: 0.92 }] }
})
