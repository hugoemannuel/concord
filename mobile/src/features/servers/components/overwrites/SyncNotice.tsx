import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../../shared/store/toastStore'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { syncChannelWithCategory } from '../../api/categories'
import { actionErrorMessage } from '../../lib/permissionErrors'
import { useServersStore } from '../../store/serversStore'

/** Se o canal segue a categoria dele e, se não segue, o botão para voltar a seguir (o CategorySyncNotice do desktop). */
export function SyncNotice({ serverId, channelId, canSync }: { serverId: string; channelId: string; canSync: boolean }) {
  const layout = useServersStore((s) => s.layoutByServer[serverId])
  const [busy, setBusy] = useState(false)
  const placement = layout?.channels.find((item) => item.channel_id === channelId)
  const category = layout?.categories.find((item) => item.id === placement?.category_id)
  if (!placement || !category) return null
  const sync = async (): Promise<void> => {
    setBusy(true)
    try {
      await syncChannelWithCategory(serverId, channelId)
      await useServersStore.getState().loadChannels(serverId)
      showToast('Canal sincronizado com a categoria.')
    } catch (err) {
      showToast(actionErrorMessage(err, 'Não foi possível sincronizar o canal.'), 'error')
    } finally {
      setBusy(false)
    }
  }
  if (placement.synced ?? true) {
    return (
      <Text style={styles.box}>
        Sincronizado com a categoria <Text style={styles.strong}>{category.name}</Text>. Mudar algo aqui faz o canal ter permissões próprias.
      </Text>
    )
  }
  return (
    <View style={[styles.box, styles.warning]}>
      <Text style={styles.text}>
        Este canal tem permissões próprias e não segue a categoria <Text style={styles.strong}>{category.name}</Text>. Mesmo assim, quem não vê a categoria não vê o canal.
      </Text>
      {canSync ? (
        <View style={styles.action}>
          <Button title="Sincronizar" variant="secondary" onPress={() => void sync()} disabled={busy} />
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: 'rgba(255,255,255,0.03)', color: colors.textMuted, fontSize: fontSize.sm },
  warning: { borderColor: 'rgba(252,181,41,0.4)', backgroundColor: 'rgba(252,181,41,0.1)' },
  text: { color: colors.textNormal, fontSize: fontSize.sm },
  strong: { color: colors.textStrong, fontWeight: '700' },
  action: { alignItems: 'flex-end' }
})
