import { Ionicons } from '@expo/vector-icons'
import { useMemo, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { darkColors, radius } from '../../../shared/theme/tokens'
import { RIPPLE_ON_COLOR, Touchable } from '../../../shared/ui/Touchable'
import type { DraftAttachment, ReplaceDraft } from '../../chat/lib/attachments'
import { ORIGINAL } from '../lib/editState'
import { editableType } from '../lib/photo'
import { useImageEditorStore } from '../store/imageEditorStore'

/** A miniatura da foto: tocar abre o editor. GIF e imagem animada não abrem (a edição guardaria só um quadro). */
export function EditablePreview({ draft, onReplace, children }: { draft: DraftAttachment; onReplace: ReplaceDraft; children: ReactNode }) {
  const request = draft.edit ?? { original: draft.file, state: ORIGINAL }
  const { uri } = request.original
  const still = useMemo(() => editableType(uri) !== null, [uri])
  if (!still) return children
  const edit = async (): Promise<void> => {
    const result = await useImageEditorStore.getState().open(request)
    if (result) onReplace(draft.localId, result)
  }
  return (
    <Touchable accessibilityLabel={`Editar foto ${draft.file.name}`} onPress={() => void edit()} ripple={RIPPLE_ON_COLOR}>
      {children}
      <View pointerEvents="none" style={styles.badge}>
        <Ionicons name="pencil" size={16} color={darkColors.textStrong} />
      </View>
    </Touchable>
  )
}

const styles = StyleSheet.create({
  badge: { position: 'absolute', right: 4, bottom: 4, width: 28, height: 28, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.7)' }
})
