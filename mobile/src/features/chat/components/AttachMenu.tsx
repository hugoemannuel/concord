import { Ionicons } from '@expo/vector-icons'
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors, fontSize, MIN_TOUCH, spacing } from '../../../shared/theme/tokens'
import type { PickedFile } from '../lib/attachments'
import { pickDocuments, pickFromCamera, pickFromGallery } from '../lib/pickFiles'

const OPTIONS: { icon: keyof typeof Ionicons.glyphMap; label: string; pick: () => Promise<PickedFile[]> }[] = [
  { icon: 'images', label: 'Fotos e vídeos', pick: pickFromGallery },
  { icon: 'camera', label: 'Câmera', pick: pickFromCamera },
  { icon: 'document', label: 'Arquivos', pick: pickDocuments }
]

interface AttachMenuProps {
  onPicked: (files: PickedFile[]) => void
  onClose: () => void
  /** Criar enquete (o botão de enquete do campo, no desktop). */
  onPoll?: () => void
  /** Escolher quando enviar o que está no campo. */
  onSchedule?: () => void
}

/** Folha de baixo para escolher de onde vem o anexo (galeria, câmera ou arquivos). */
export function AttachMenu({ onPicked, onClose, onPoll, onSchedule }: AttachMenuProps) {
  const { bottom } = useSafeAreaInsets()

  async function choose(pick: () => Promise<PickedFile[]>): Promise<void> {
    onClose()
    try {
      onPicked(await pick())
    } catch {
      // seletor indisponível ou fechado de forma anormal: nada a anexar
    }
  }

  const run = (action: () => void): void => {
    onClose()
    action()
  }

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Fechar menu de anexos" />
      <View style={[styles.sheet, { paddingBottom: Math.max(spacing.md, bottom) }]}>
        {OPTIONS.map((o) => (
          <Pressable key={o.label} accessibilityRole="button" accessibilityLabel={o.label} onPress={() => void choose(o.pick)} style={styles.row}>
            <Ionicons name={o.icon} size={22} color={colors.textBrand} />
            <Text style={styles.label}>{o.label}</Text>
          </Pressable>
        ))}
        {onPoll ? <ActionRow icon="stats-chart" label="Criar enquete" onPress={() => run(onPoll)} /> : null}
        {onSchedule ? <ActionRow icon="time" label="Enviar depois" onPress={() => run(onSchedule)} /> : null}
      </View>
    </Modal>
  )
}

/** Item do menu que não é um anexo. */
function ActionRow({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.row}>
      <Ionicons name={icon} size={22} color={colors.textBrand} />
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { backgroundColor: colors.bgFloating, borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: spacing.md },
  row: { minHeight: MIN_TOUCH + 8, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.sm },
  label: { color: colors.textNormal, fontSize: fontSize.md }
})
