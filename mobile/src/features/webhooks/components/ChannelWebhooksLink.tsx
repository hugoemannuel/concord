import { router } from 'expo-router'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import type { Channel } from '../../servers/api/channels'
import { useServerAccess } from '../../servers/hooks/useServerAccess'
import { webhookChannels } from '../lib/webhookView'
import { useWebhookFocusStore } from '../store/webhookFocusStore'

/** Atalho em "Editar canal" para os webhooks dele. */
export function ChannelWebhooksLink({ serverId, channel, onOpen }: { serverId: string; channel: Channel | null; onOpen: () => void }) {
  const { canManageServer } = useServerAccess(serverId)
  if (!channel || !canManageServer || webhookChannels([channel]).length === 0) return null
  const open = (): void => {
    onOpen()
    useWebhookFocusStore.getState().focus(channel.id)
    router.push(`/servidor/${serverId}/configuracoes/webhooks`)
  }
  return (
    <View style={styles.box}>
      <View style={styles.texts}>
        <Text style={styles.title}>Webhooks</Text>
        <Text style={styles.hint}>Deixe outros sites e programas escreverem neste canal.</Text>
      </View>
      <Button title="Abrir" label="Abrir os webhooks do canal" variant="secondary" onPress={open} />
    </View>
  )
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  texts: { flex: 1, minWidth: 0, gap: 2 },
  title: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '500' },
  hint: { color: colors.textMuted, fontSize: fontSize.sm }
})
