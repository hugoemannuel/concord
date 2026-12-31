import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useKeyboardOverlap } from '../../../shared/hooks/useKeyboardOverlap'
import { darkColors } from '../../../shared/theme/tokens'
import { ConfirmSheet } from '../../../shared/ui/ConfirmSheet'
import { SheetPortal } from '../../../shared/ui/sheet/sheetHost'
import { useEditor, type Editor } from '../hooks/useEditor'
import type { Photo } from '../lib/photo'
import type { Viewport } from '../lib/viewport'
import type { EditRequest, EditResult } from '../store/imageEditorStore'
import { CropOverlay } from './CropOverlay'
import { EditorFooter } from './EditorFooter'
import { EditorStage } from './EditorStage'
import { EditorTopBar } from './EditorTopBar'
import { ItemsSurface } from './ItemsSurface'
import { PenSurface } from './PenSurface'
import { PicturePicker } from './PicturePicker'
import { TextWriter } from './TextWriter'

/** A ferramenta em uso, por cima da foto. */
function ActiveTool({ editor, photo, viewport }: { editor: Editor; photo: Photo; viewport: Viewport }) {
  const { mode, history } = editor
  if (mode === 'crop') return <CropOverlay stage={viewport.stage} history={history} natural={photo.natural} />
  if (mode === 'pen') return <PenSurface viewport={viewport} history={history} pen={editor.pen} />
  if (mode === 'text') return null
  return <ItemsSurface viewport={viewport} history={history} items={editor.items} onOpen={editor.openItem} />
}

/** A foto ou, enquanto ela não abre, a espera. */
function Stage({ editor }: { editor: Editor }) {
  const { photo, failed, history, mode, text } = editor
  if (!photo) {
    return <View style={styles.waiting}>{failed ? null : <ActivityIndicator accessibilityLabel="Abrindo a imagem" color={darkColors.white} />}</View>
  }
  return (
    <View style={styles.stage}>
      <EditorStage photo={photo} state={history.shown} whole={mode === 'crop'} hidden={text.draft?.id}>
        {(viewport) => <ActiveTool editor={editor} photo={photo} viewport={viewport} />}
      </EditorStage>
      {text.draft ? <TextWriter draft={text.draft} tool={text} /> : null}
    </View>
  )
}

/** Editor de foto em tela cheia: a foto no meio, as ferramentas em cima e as opções embaixo. */
export function ImageEditor({ request, onDone }: { request: EditRequest; onDone: (result: EditResult | null) => void }) {
  const insets = useSafeAreaInsets()
  const { ref, overlap, onLayout } = useKeyboardOverlap()
  const editor = useEditor(request, onDone)
  return (
    <>
      <SheetPortal onBack={editor.busy ? undefined : editor.back}>
        <View ref={ref} onLayout={onLayout} style={[styles.screen, { paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, overlap) }]}>
          <EditorTopBar editor={editor} />
          <Stage editor={editor} />
          <EditorFooter editor={editor} />
        </View>
      </SheetPortal>
      {editor.mode === 'sticker' ? <PicturePicker onPick={editor.addPicture} onClose={editor.back} /> : null}
      {editor.leaving ? (
        <ConfirmSheet title="Descartar a edição?" confirmLabel="Descartar" onConfirm={async () => onDone(null)} onClose={editor.stay}>
          O que você mudou agora nesta foto vai se perder.
        </ConfirmSheet>
      ) : null}
    </>
  )
}

const styles = StyleSheet.create({
  screen: { ...StyleSheet.absoluteFill, backgroundColor: '#000000' },
  stage: { flex: 1 },
  waiting: { flex: 1, alignItems: 'center', justifyContent: 'center' }
})
