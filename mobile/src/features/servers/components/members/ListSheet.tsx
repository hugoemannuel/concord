import type { ReactNode } from 'react'
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { IconButton } from '../../../../shared/ui/IconButton'

/**
 * Folha de baixo para listas longas: o conteúdo é a própria lista, que rola e só desenha o que aparece. O ModalSheet põe
 * tudo num ScrollView e desenharia todos de uma vez.
 */
export function ListSheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { bottom } = useSafeAreaInsets()
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={`Fechar ${title}`} />
      <View style={[styles.sheet, { paddingBottom: bottom }]}>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={styles.title}>
            {title}
          </Text>
          <IconButton icon="close" label="Fechar" onPress={onClose} />
        </View>
        {children}
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { height: '85%', backgroundColor: colors.bgFloating, borderTopLeftRadius: 16, borderTopRightRadius: 16, paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { flex: 1, color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' }
})
