import { StyleSheet, Text } from 'react-native'
import { colors, fontSize } from '../../../shared/theme/tokens'
import type { ScheduleDraft } from '../hooks/useScheduleDraft'
import { MAX_SCHEDULE_DAYS, scheduleTimes } from '../lib/quickTimes'
import { WhenSheet } from './WhenSheet'

/** "Enviar depois": quando mandar o que está no campo. */
export function ScheduleSheet({ draft, onClose }: { draft: ScheduleDraft; onClose: () => void }) {
  const pick = async (at: Date): Promise<void> => {
    if (await draft.schedule(at)) onClose()
  }
  return (
    <WhenSheet title="Enviar depois" times={scheduleTimes} maxDays={MAX_SCHEDULE_DAYS} confirmLabel="Agendar" busy={draft.busy} onPick={(at) => void pick(at)} onClose={onClose}>
      <Text style={styles.text} numberOfLines={3}>
        {draft.text}
      </Text>
    </WhenSheet>
  )
}

const styles = StyleSheet.create({ text: { color: colors.textNormal, fontSize: fontSize.sm } })
