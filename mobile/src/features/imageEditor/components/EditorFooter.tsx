import { StyleSheet, Text, View } from 'react-native'
import { darkColors, fontSize, MIN_TOUCH, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import type { Editor } from '../hooks/useEditor'
import { isUntouched, ORIGINAL } from '../lib/editState'
import { CropBar } from './CropBar'
import { ItemBar } from './ItemBar'
import { PenBar } from './PenBar'
import { TextBar } from './TextWriter'

/** As opções da ferramenta aberta ou, sem ela, da peça escolhida. */
function ToolOptions({ editor }: { editor: Editor }) {
  const { mode, photo, history, items, text } = editor
  if (mode === 'crop') return photo && <CropBar history={history} natural={photo.natural} />
  if (mode === 'pen') return <PenBar pen={editor.pen} onPen={editor.setPen} />
  if (text.draft) return <TextBar draft={text.draft} tool={text} />
  return items.selected && <ItemBar item={items.selected} items={items} onOpen={editor.openItem} />
}

/** Concluir e voltar ao original; escrevendo, só o "Pronto" do texto. */
function Actions({ editor }: { editor: Editor }) {
  const { history, ready, busy } = editor
  if (editor.text.draft) return <Button title="Pronto" onPress={() => editor.show(null)} />
  return (
    <>
      {isUntouched(history.now) ? null : <Button title="Voltar ao original" variant="secondary" disabled={!ready} onPress={() => history.apply(ORIGINAL)} />}
      <Button title="Concluir" loading={busy} disabled={!ready} onPress={editor.finish} />
    </>
  )
}

export function EditorFooter({ editor }: { editor: Editor }) {
  return (
    <View style={styles.footer}>
      {editor.problem ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {editor.problem}
        </Text>
      ) : null}
      <View style={styles.options}>
        <ToolOptions editor={editor} />
      </View>
      <View style={styles.actions}>
        <Actions editor={editor} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  footer: { gap: spacing.sm, paddingHorizontal: spacing.md, paddingBottom: spacing.md },
  error: { color: darkColors.textDanger, fontSize: fontSize.sm, textAlign: 'center' },
  // A foto não muda de tamanho ao escolher uma peça.
  options: { minHeight: MIN_TOUCH, justifyContent: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: spacing.sm }
})
