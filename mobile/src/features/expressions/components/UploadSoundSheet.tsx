import * as DocumentPicker from 'expo-document-picker'
import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import type { UploadFile } from '../../../shared/api/upload'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Banner } from '../../../shared/ui/Banner'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { clipPlayer } from '../../soundboard/lib/soundboardPlayer'
import type { NewExpression } from '../hooks/useServerExpressions'
import { formatSoundDuration } from '../lib/expressionRules'
import { MAX_SOUND_NAME, readSoundDuration, soundFileError, soundNameFromFile } from '../lib/soundUpload'

// Emojis sugeridos para o botão do som (conteúdo, não ícone): os mesmos do desktop.
const PRESET_EMOJIS = ['🎺', '😂', '🔥', '💀', '🎉', '👏', '🚨', '💥', '🥁', '🐸', '🎸', '🔔']

interface PickedSound extends UploadFile {
  durationMs: number
}

/** Escolhe um áudio do aparelho e confere; null se a pessoa desistiu. */
async function pickSound(): Promise<{ sound: PickedSound } | { error: string } | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: 'audio/*', copyToCacheDirectory: true })
  const asset = result.canceled ? undefined : result.assets[0]
  if (!asset) return null
  const durationMs = await readSoundDuration(asset)
  const error = soundFileError({ size: asset.size ?? 0 }, durationMs)
  return error ? { error } : { sound: { uri: asset.uri, name: asset.name, mimeType: asset.mimeType ?? 'audio/mpeg', durationMs } }
}

function EmojiField({ emoji, onChange }: { emoji: string; onChange: (emoji: string) => void }) {
  return (
    <View style={styles.field}>
      <View style={styles.presets}>
        {PRESET_EMOJIS.map((e) => (
          <Pressable key={e} accessibilityRole="button" accessibilityLabel={`Emoji ${e}`} accessibilityState={{ selected: emoji === e }} onPress={() => onChange(e)} style={[styles.preset, emoji === e && styles.presetOn]}>
            <Text style={styles.presetText}>{e}</Text>
          </Pressable>
        ))}
      </View>
      <Input label="Ícone / Emoji" value={emoji} maxLength={16} onChangeText={onChange} />
    </View>
  )
}

/** "Adicionar som à mesa de áudio": arquivo do aparelho, nome do botão e emoji. */
export function UploadSoundSheet({ upload, onClose }: { upload: (input: NewExpression, file: UploadFile) => Promise<void>; onClose: () => void }) {
  const [sound, setSound] = useState<PickedSound | null>(null)
  const [name, setName] = useState('')
  const [emoji, setEmoji] = useState(PRESET_EMOJIS[0])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<'pick' | 'send' | null>(null)
  // Fechou a folha: a prévia para junto.
  useEffect(() => () => clipPlayer.stopAll(), [])
  const choose = async (): Promise<void> => {
    setBusy('pick')
    const picked = await pickSound().catch(() => ({ error: 'O áudio precisa ser válido e ter entre 0,1s e 15s de duração.' }))
    setBusy(null)
    if (!picked) return
    if ('error' in picked) return setError(picked.error)
    setError(null)
    setSound(picked.sound)
    setName((current) => current || soundNameFromFile(picked.sound.name))
  }
  const send = async (): Promise<void> => {
    if (!sound) return
    setBusy('send')
    try {
      await upload({ name: name.trim(), emoji, duration_ms: sound.durationMs }, sound)
      showToast('Som adicionado à mesa de áudio!')
      onClose()
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'Não foi possível enviar o áudio.')
      setBusy(null)
    }
  }
  return (
    <ModalSheet title="Adicionar som à mesa de áudio" onClose={busy === 'send' ? undefined : onClose}>
      <View style={styles.field}>
        <Text style={styles.hint}>Arquivo de áudio (máx. 15s e 5 MB)</Text>
        {sound ? (
          <Text style={styles.file}>
            {sound.name} · {formatSoundDuration(sound.durationMs)}
          </Text>
        ) : null}
        <Button title={sound ? 'Trocar arquivo' : 'Escolher arquivo'} variant="secondary" loading={busy === 'pick'} onPress={() => void choose()} />
        {sound ? <Button title="Ouvir prévia" variant="secondary" onPress={() => clipPlayer.play(sound.uri, 1, undefined, sound.durationMs + 2000)} /> : null}
      </View>
      <Input label="Nome do botão" value={name} maxLength={MAX_SOUND_NAME} placeholder="Ex.: Corneta, Risada, Tambores…" onChangeText={setName} />
      <EmojiField emoji={emoji} onChange={setEmoji} />
      {error ? <Banner message={error} /> : null}
      <Button title="Salvar na mesa" variant="contrast" disabled={!sound || !name.trim() || busy === 'pick'} loading={busy === 'send'} onPress={() => void send()} />
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
  hint: { color: colors.textMuted, fontSize: fontSize.sm },
  file: { color: colors.textStrong, fontSize: fontSize.sm },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  preset: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1, borderColor: 'transparent' },
  presetOn: { borderColor: colors.borderStrong, backgroundColor: colors.bgAccent },
  presetText: { fontSize: 22 }
})
