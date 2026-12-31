import { useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { darkColors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ConfirmSheet } from '../../../shared/ui/ConfirmSheet'
import { SheetPortal } from '../../../shared/ui/sheet/sheetHost'
import { useEditHistory } from '../hooks/useEditHistory'
import { useEditOutput } from '../hooks/useEditOutput'
import { usePhoto } from '../hooks/usePhoto'
import { isUntouched, ORIGINAL } from '../lib/editState'
import { DEFAULT_PEN } from '../lib/strokes'
import type { EditRequest, EditResult } from '../store/imageEditorStore'
import { CropBar } from './CropBar'
import { CropOverlay } from './CropOverlay'
import { EditorStage } from './EditorStage'
import { EditorTopBar, type EditorMode } from './EditorTopBar'
import { PenBar } from './PenBar'
import { PenSurface } from './PenSurface'

/** Editor de foto em tela cheia: a foto no meio, as ferramentas em cima e as opções embaixo. */
export function ImageEditor({ request, onDone }: { request: EditRequest; onDone: (result: EditResult | null) => void }) {
  const insets = useSafeAreaInsets()
  const { photo, failed } = usePhoto(request.original)
  const history = useEditHistory(request.state)
  const [mode, setMode] = useState<EditorMode>(null)
  const [pen, setPen] = useState(DEFAULT_PEN)
  const [leaving, setLeaving] = useState(false)
  const output = useEditOutput(photo, history.now, onDone)
  const ready = photo !== null && !output.busy
  const problem = failed ?? output.error

  const leave = (): void => (history.changed ? setLeaving(true) : onDone(null))
  /** O Voltar do Android sai primeiro da ferramenta aberta; depois, do editor. */
  const back = (): void => (mode ? setMode(null) : leave())

  return (
    <>
      <SheetPortal onBack={output.busy ? undefined : back}>
        <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
          <EditorTopBar mode={mode} onMode={setMode} ready={ready} canUndo={history.canUndo} onUndo={history.undo} onDownload={output.download} onClose={leave} />
          {photo ? (
            <EditorStage photo={photo} state={history.shown} whole={mode === 'crop'}>
              {(viewport) => (
                <>
                  {mode === 'crop' ? <CropOverlay stage={viewport.stage} history={history} natural={photo.natural} /> : null}
                  {mode === 'pen' ? <PenSurface viewport={viewport} history={history} pen={pen} /> : null}
                </>
              )}
            </EditorStage>
          ) : (
            <View style={styles.waiting}>{failed ? null : <ActivityIndicator accessibilityLabel="Abrindo a imagem" color={darkColors.white} />}</View>
          )}
          <View style={styles.footer}>
            {problem ? (
              <Text accessibilityRole="alert" style={styles.error}>
                {problem}
              </Text>
            ) : null}
            {mode === 'crop' && photo ? <CropBar history={history} natural={photo.natural} /> : null}
            {mode === 'pen' ? <PenBar pen={pen} onPen={setPen} /> : null}
            <View style={styles.actions}>
              {isUntouched(history.now) ? null : <Button title="Voltar ao original" variant="secondary" disabled={!ready} onPress={() => history.apply(ORIGINAL)} />}
              <Button title="Concluir" loading={output.busy} disabled={!ready} onPress={output.finish} />
            </View>
          </View>
        </View>
      </SheetPortal>
      {leaving ? (
        <ConfirmSheet title="Descartar a edição?" confirmLabel="Descartar" onConfirm={async () => onDone(null)} onClose={() => setLeaving(false)}>
          O que você mudou agora nesta foto vai se perder.
        </ConfirmSheet>
      ) : null}
    </>
  )
}

const styles = StyleSheet.create({
  screen: { ...StyleSheet.absoluteFill, backgroundColor: '#000000' },
  waiting: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  footer: { gap: spacing.sm, paddingHorizontal: spacing.md, paddingBottom: spacing.md },
  error: { color: darkColors.textDanger, fontSize: fontSize.sm, textAlign: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: spacing.sm }
})
