import { Ionicons } from '@expo/vector-icons'
import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, Text } from 'react-native'
import { colors, fontSize, MIN_TOUCH, spacing } from '../../../shared/theme/tokens'
import { Sheet } from '../../../shared/ui/sheet/Sheet'
import type { PickedFile } from '../lib/attachments'
import { hasCopiedImage, pasteImage } from '../lib/pasteImage'
import { pickDocuments, pickFromCamera, pickFromGallery } from '../lib/pickFiles'

interface PickOption {
  icon: keyof typeof Ionicons.glyphMap
  label: string
  pick: () => Promise<PickedFile[]>
}

const OPTIONS: PickOption[] = [
  { icon: 'images', label: 'Fotos e vídeos', pick: pickFromGallery },
  { icon: 'camera', label: 'Câmera', pick: pickFromCamera },
  { icon: 'document', label: 'Arquivos', pick: pickDocuments }
]

const PASTE: PickOption = { icon: 'clipboard', label: 'Colar imagem', pick: pasteImage }

/** De onde dá para anexar agora: "Colar imagem" só aparece com uma imagem copiada. */
function usePickOptions(canPick: boolean): PickOption[] {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!canPick) return
    let closed = false
    void hasCopiedImage().then((has) => !closed && setCopied(has))
    return () => {
      closed = true
    }
  }, [canPick])
  if (!canPick) return []
  return copied ? [...OPTIONS, PASTE] : OPTIONS
}

interface AttachMenuProps {
  /** Arquivos escolhidos; sem isso (não pode mandar arquivos), as opções de anexo somem. */
  onPicked?: (files: PickedFile[]) => void
  onClose: () => void
  /** Criar enquete (o botão de enquete do campo, no desktop). */
  onPoll?: () => void
  /** Escolher quando enviar o que está no campo. */
  onSchedule?: () => void
}

/** Folha de baixo para escolher de onde vem o anexo (galeria, câmera ou arquivos). */
export function AttachMenu({ onPicked, onClose, onPoll, onSchedule }: AttachMenuProps) {
  const options = usePickOptions(Boolean(onPicked))

  async function choose(pick: () => Promise<PickedFile[]>): Promise<void> {
    onClose()
    try {
      onPicked?.(await pick())
    } catch {
      // seletor indisponível ou fechado de forma anormal: nada a anexar
    }
  }

  const run = (action: () => void): void => {
    onClose()
    action()
  }

  return (
    <Sheet closeLabel="Fechar menu de anexos" onClose={onClose} style={styles.sheet}>
      {options.map((o) => (
        <Pressable key={o.label} accessibilityRole="button" accessibilityLabel={o.label} onPress={() => void choose(o.pick)} style={styles.row}>
          <Ionicons name={o.icon} size={22} color={colors.textBrand} />
          <Text style={styles.label}>{o.label}</Text>
        </Pressable>
      ))}
      {onPoll ? <ActionRow icon="stats-chart" label="Criar enquete" onPress={() => run(onPoll)} /> : null}
      {onSchedule ? <ActionRow icon="time" label="Enviar depois" onPress={() => run(onSchedule)} /> : null}
    </Sheet>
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
  sheet: { paddingHorizontal: spacing.md },
  row: { minHeight: MIN_TOUCH + 8, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.sm },
  label: { color: colors.textNormal, fontSize: fontSize.md }
})
