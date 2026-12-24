import { ScrollView, StyleSheet } from 'react-native'
import { colors, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { KeyboardScreen } from '../../../shared/ui/KeyboardScreen'
import { NoticeCard } from './NoticeCard'

/** O aviso aberto pelo link (salinha://aviso/<id>). */
export function NoticeScreen({ id, onClose }: { id: string; onClose: () => void }) {
  return (
    <KeyboardScreen style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <NoticeCard key={id} id={id} full />
        <Button title="Voltar" variant="secondary" onPress={onClose} />
      </ScrollView>
    </KeyboardScreen>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary },
  content: { padding: spacing.lg, gap: spacing.lg }
})
