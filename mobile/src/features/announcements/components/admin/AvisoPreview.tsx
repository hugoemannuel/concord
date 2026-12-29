import { Image, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { Card, Tag } from '../../../team/components/kit/Blocks'
import type { AvisoDraft } from '../../lib/avisoDraft'
import { avisoBadgeLabel } from '../../lib/avisoTarget'

/** Como o aviso vai aparecer. Só para ver: os botões não recebem toque nem foco. */
export function AvisoPreview({ draft, imageUri }: { draft: AvisoDraft; imageUri: string | null }) {
  const button = draft.destination ? draft.buttonLabel : ''
  const { target } = draft
  const badge = avisoBadgeLabel({ target_type: target.type, target_label: target.type === 'todos' ? '' : target.label })
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
      <Card>
        <Text style={styles.title}>{draft.title || 'Título'}</Text>
        {imageUri ? <Image source={{ uri: imageUri }} style={styles.image} resizeMode="contain" /> : null}
        {badge ? (
          <View style={styles.badge}>
            <Tag label={badge} />
          </View>
        ) : null}
        <Text style={styles.text}>{draft.text || 'Texto'}</Text>
        {button ? <Button title={button} onPress={() => undefined} /> : null}
        <Button title="Entendi" variant={button ? 'secondary' : 'primary'} onPress={() => undefined} />
      </Card>
    </View>
  )
}

const styles = StyleSheet.create({
  badge: { flexDirection: 'row' },
  title: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  text: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20 },
  image: { width: '100%', height: 200, borderRadius: radius.lg, backgroundColor: colors.bgPrimary, marginVertical: spacing.xs }
})
