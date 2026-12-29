import { Image, StyleSheet, Text, View } from 'react-native'
import { mediaSrc } from '../../../shared/lib/mediaUrl'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { openLink } from '../../bots/lib/openLink'
import { Tag } from '../../team/components/kit/Blocks'
import { useApoioStore } from '../../apoio/store/apoioStore'
import type { Aviso } from '../api/avisos'
import { resolveTarget, type AvisoAction } from '../lib/avisos'
import { avisoBadgeLabel } from '../lib/avisoTarget'
import type { AnnouncementContentProps } from '../lib/types'

function runAction(action: AvisoAction, { onClose, onOpen }: AnnouncementContentProps): void {
  if (action.kind === 'route') {
    onOpen(action.path)
    return
  }
  onClose()
  if (action.kind === 'apoio') useApoioStore.getState().show()
  else openLink(action.url)
}

/** Aviso enviado pelo time tech, uma vez por aparelho (ADR 0093): folha de baixo. */
export function AvisoAnnouncement({ aviso, ...nav }: AnnouncementContentProps & { aviso: Aviso }) {
  const image = mediaSrc(aviso.image_url)
  const action = resolveTarget(aviso.button_target)
  const badge = avisoBadgeLabel(aviso)
  return (
    <ModalSheet title={aviso.title} onClose={nav.onClose}>
      {image ? <Image accessible={false} source={{ uri: image }} style={styles.image} resizeMode="contain" /> : null}
      {badge ? (
        <View style={styles.badge}>
          <Tag label={badge} />
        </View>
      ) : null}
      <Text style={styles.body}>{aviso.text}</Text>
      <View style={styles.actions}>
        {action ? <Button title={aviso.button_label} onPress={() => runAction(action, nav)} /> : null}
        <Button title="Entendi" variant={action ? 'secondary' : 'primary'} onPress={nav.onClose} />
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  image: { width: '100%', height: 200, borderRadius: radius.lg, backgroundColor: colors.bgPrimary },
  badge: { flexDirection: 'row' },
  body: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20 },
  actions: { gap: spacing.sm }
})
