import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { AskSheet } from '../../../team/components/kit/AskSheet'
import { Card } from '../../../team/components/kit/Blocks'
import type { PluginReport } from '../../api/review'
import { pluginErrorText } from '../../lib/pluginErrors'
import { reasonLabel } from '../../lib/reportReasons'
import { usePluginReviewStore } from '../../store/pluginReviewStore'

/** Denúncia em aberto de um plugin. Resolver fecha todas do mesmo plugin. */
export function ReportCard({ report: r, onFind }: { report: PluginReport; onFind: (name: string) => void }) {
  const [asking, setAsking] = useState(false)
  return (
    <Card>
      <Text style={styles.name}>
        {r.plugin_name} <Text style={styles.muted}>versão {r.version}</Text>
      </Text>
      <Text style={styles.text}>{reasonLabel(r.reason)}</Text>
      {r.details ? <Text style={styles.text}>{r.details}</Text> : null}
      <Text style={styles.muted}>Denúncia de @{r.reporter_username}</Text>
      <View style={styles.actions}>
        <Button title="Procurar o plugin" variant="secondary" onPress={() => onFind(r.plugin_name)} />
        <Button title="Marcar como resolvida" variant="secondary" onPress={() => setAsking(true)} />
      </View>
      {asking ? (
        <AskSheet
          title="Marcar como resolvida"
          subject={r.plugin_name}
          text="Fecha todas as denúncias em aberto deste plugin."
          submit="Marcar como resolvida"
          tone="primary"
          onSubmit={() => usePluginReviewStore.getState().resolveReports(r.plugin_id)}
          errorText={pluginErrorText}
          onClose={() => setAsking(false)}
        />
      ) : null}
    </Card>
  )
}

const styles = StyleSheet.create({
  name: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  text: { color: colors.textNormal, fontSize: fontSize.sm },
  muted: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '400' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }
})
