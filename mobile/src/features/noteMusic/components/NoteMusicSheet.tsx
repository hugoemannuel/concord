import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { SliderField } from '../../../shared/ui/SliderField'
import { sanitizeNoteInput } from '../../profile/lib/noteEditor'
import { useNoteMusicEditing, type NoteMusicEditing, type NoteMusicStep } from '../hooks/useNoteMusicEditing'
import { clock, MAX_CLIP_MS, MIN_CLIP_MS } from '../lib/noteMusic'
import type { NoteMusicTarget } from '../lib/target'
import { ClipPage } from './ClipPage'

const STEP_TEXT: Record<Exclude<NoteMusicStep, null>, string> = {
  opening: 'Abrindo a música…',
  cutting: 'Cortando o trecho…',
  sending: 'Enviando…'
}

/** O trecho e o nome: só depois de escolher o arquivo. */
function SongFields({ editing }: { editing: NoteMusicEditing }) {
  const { song, range, move, title, setTitle, titleError, previewing, preview, step } = editing
  if (!song) return null
  return (
    <>
      <SliderField
        label="Começo do trecho"
        display={`${clock(range.startMs)} de ${clock(song.durationMs)}`}
        value={range.startMs}
        min={0}
        max={Math.max(500, song.durationMs - range.lengthMs)}
        step={500}
        onChange={(startMs) => move({ startMs })}
      />
      <SliderField
        label="Duração do trecho"
        display={`${Math.round(range.lengthMs / 1000)} s`}
        value={range.lengthMs}
        min={MIN_CLIP_MS}
        max={Math.max(MIN_CLIP_MS + 1000, Math.min(MAX_CLIP_MS, song.durationMs))}
        step={1000}
        onChange={(lengthMs) => move({ lengthMs })}
      />
      <Button title={previewing ? 'Parar' : 'Ouvir trecho'} variant="secondary" disabled={step !== null} onPress={preview} />
      <Input label="Nome da música" value={title} editable={step === null} onChangeText={setTitle} error={titleError ?? undefined} />
    </>
  )
}

/** Escolher a música da nota: o arquivo, o trecho de até 30 s, o nome e o texto (a janela do desktop, numa folha). */
export function NoteMusicSheet({ target, onSaved, onClose }: { target: NoteMusicTarget; onSaved?: () => void; onClose: () => void }) {
  const editing = useNoteMusicEditing(target, () => {
    onSaved?.()
    onClose()
  })
  const { bridge, song, step, error, text, setText, textError, canSave } = editing
  return (
    <ModalSheet title="Música na nota" onClose={step ? undefined : onClose}>
      <Text style={styles.text}>Escolha um áudio e um trecho de até 30 segundos. Só o trecho é enviado, e ele toca quando alguém toca no seu balão.</Text>
      <Button title={song ? 'Trocar arquivo' : 'Escolher arquivo'} variant="secondary" disabled={step !== null} onPress={() => void editing.pick()} />
      {song ? (
        <Text numberOfLines={1} style={styles.file}>
          {song.name}
        </Text>
      ) : null}
      <SongFields editing={editing} />
      <Input
        label="Nota"
        value={text}
        editable={step === null}
        placeholder="No que você está pensando?"
        onChangeText={(value) => setText(sanitizeNoteInput(value))}
        error={textError ?? undefined}
      />
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      {step ? (
        <Text accessibilityLiveRegion="polite" style={styles.file}>
          {STEP_TEXT[step]}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <Button title="Cancelar" variant="secondary" disabled={step !== null} onPress={onClose} />
        <Button title="Salvar" disabled={!canSave} onPress={() => void editing.save()} />
      </View>
      <ClipPage onBridge={(next) => (bridge.current = next)} />
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  text: { color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 20 },
  file: { color: colors.textMuted, fontSize: fontSize.xs },
  error: { color: colors.textDanger, fontSize: fontSize.sm },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm }
})
