import { StyleSheet } from 'react-native'
import { colors, radius, spacing } from '../../../shared/theme/tokens'

/** A caixa e a imagem do cartão, iguais carregando e pronto. */
export const embedStyles = StyleSheet.create({
  card: {
    marginTop: spacing.xs,
    width: '100%',
    maxWidth: 432,
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.sm,
    borderLeftWidth: 4,
    borderLeftColor: colors.borderStrong,
    backgroundColor: colors.bgSurface
  },
  image: { width: '100%', aspectRatio: 16 / 9, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.bgTertiary }
})
