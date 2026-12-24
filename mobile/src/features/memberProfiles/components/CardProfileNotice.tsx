import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { TextLink } from '../../../shared/ui/TextLink'

/** Acima do cartão: avisa que há perfil neste servidor e alterna com o perfil global. */
export function CardProfileNotice({ showingGlobal, onToggle }: { showingGlobal: boolean; onToggle: () => void }) {
  return (
    <View style={styles.box}>
      <Text style={styles.text}>{showingGlobal ? 'Perfil global' : 'Perfil neste servidor'}</Text>
      <TextLink title={showingGlobal ? 'Ver perfil do servidor' : 'Ver perfil global'} onPress={onToggle} />
    </View>
  )
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: spacing.md, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgInput },
  text: { color: colors.textSecondary, fontSize: fontSize.xs }
})
