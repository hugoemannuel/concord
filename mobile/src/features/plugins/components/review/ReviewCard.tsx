import { useRouter } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../../shared/store/toastStore'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { AskSheet } from '../../../team/components/kit/AskSheet'
import { Card } from '../../../team/components/kit/Blocks'
import { Notice } from '../../../team/components/kit/LoadPane'
import { pluginCodeRoute } from '../../../team/lib/teamArea'
import type { Plugin } from '../../api/plugins'
import { pluginErrorText } from '../../lib/pluginErrors'
import { reviewActions, type ReviewAction } from '../../lib/reviewActions'
import { versionText, versionToSee } from '../../lib/versionText'
import { usePluginReviewStore } from '../../store/pluginReviewStore'
import { PermissionList } from '../PermissionList'
import { StatusBadge } from '../PluginBadges'
import { PluginHeading } from '../PluginHeading'

const NOTE = { label: 'Motivo (o autor vai ler)', max: 500 }
const VARIANT = { approve: 'primary', restore: 'primary', reject: 'secondary', remove: 'danger' } as const

interface DecisionSheetProps {
  plugin: Plugin
  action: ReviewAction
  onDecided?: () => void
  onClose: () => void
}

/** Confirma a decisão com o nome do plugin; recusar e tirar do ar pedem o motivo. */
function DecisionSheet({ plugin, action, onDecided, onClose }: DecisionSheetProps) {
  const decide = async (note: string): Promise<void> => {
    await usePluginReviewStore.getState().decide(plugin.id, { ...action.decision, note: note || undefined })
    showToast('Decisão salva.')
    onDecided?.()
  }
  const asksNote = action.note === 'required'
  return (
    <AskSheet
      title={action.label}
      subject={`${plugin.name} (@${plugin.author_username})`}
      text={versionText(plugin)}
      submit={action.label}
      tone={asksNote ? 'danger' : 'primary'}
      note={asksNote ? NOTE : undefined}
      onSubmit={decide}
      errorText={pluginErrorText}
      onClose={onClose}
    />
  )
}

/** Um plugin na revisão: a ficha, o que ele pede, o código e a decisão. */
export function ReviewCard({ plugin, onDecided }: { plugin: Plugin; onDecided?: () => void }) {
  const router = useRouter()
  const [asking, setAsking] = useState<ReviewAction | null>(null)
  return (
    <Card>
      <PluginHeading plugin={plugin}>
        <StatusBadge plugin={plugin} />
      </PluginHeading>
      <Text selectable style={styles.text}>
        {versionText(plugin)}
      </Text>
      <PermissionList permissions={plugin.permissions} />
      {plugin.review_note ? <Notice>Último recado: {plugin.review_note}</Notice> : null}
      <Notice>Para ver a página funcionando, abra esta tela no computador.</Notice>
      <View style={styles.actions}>
        {plugin.source === 'hosted' ? <Button title="Ver o código" variant="secondary" onPress={() => router.push(pluginCodeRoute(plugin.id, versionToSee(plugin)))} /> : null}
        {reviewActions(plugin).map((action) => (
          <Button key={action.id} title={action.label} variant={VARIANT[action.id]} onPress={() => setAsking(action)} />
        ))}
      </View>
      {asking ? <DecisionSheet plugin={plugin} action={asking} onDecided={onDecided} onClose={() => setAsking(null)} /> : null}
    </Card>
  )
}

const styles = StyleSheet.create({
  text: { color: colors.textNormal, fontSize: fontSize.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }
})
