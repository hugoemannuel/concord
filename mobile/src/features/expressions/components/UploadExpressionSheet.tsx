import * as ImagePicker from 'expo-image-picker'
import { useState } from 'react'
import { Image, Pressable, StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { ExpressionImageKind as ManagedKind } from './ExpressionImage'
import { emojiFileError, emojiNameError, emojiNameFromFile, ERROR_FORMAT, prepareSticker, stickerFileError, stickerFormError, stickerNameFromFile, uploadErrorMessage, type PickedImage } from '../lib/expressionUpload'

// Os textos dos dois formulários do desktop (EmojiUploadModal e StickerUploadModal).
const COPY: Record<ManagedKind, { title: string; hint: string; label: string; placeholder: string }> = {
  emoji: { title: 'Novo emoji', hint: 'PNG, JPEG, WEBP, AVIF ou GIF, até 256 KB. O ideal é 128×128.', label: 'Nome', placeholder: 'nome_do_emoji' },
  sticker: { title: 'Nova figurinha', hint: 'PNG, JPG, WebP ou GIF (máx. 1 MB)', label: 'Nome da figurinha', placeholder: 'ex: risada, valeu, gato' }
}

const fileErrorOf = (kind: ManagedKind, file: PickedImage): string | null => (kind === 'emoji' ? emojiFileError(file) : stickerFileError(file))
const nameFrom = (kind: ManagedKind, filename: string): string => (kind === 'emoji' ? emojiNameFromFile(filename) : stickerNameFromFile(filename))
const formErrorOf = (kind: ManagedKind, file: PickedImage | null, name: string): string | null => (kind === 'emoji' ? (emojiNameError(name) ?? (file ? null : ERROR_FORMAT)) : stickerFormError(file, name))

/** A imagem pronta para enviar, ou por que ela não serve. */
async function prepare(kind: ManagedKind, picked: PickedImage): Promise<{ file: PickedImage } | { error: string }> {
  const error = fileErrorOf(kind, picked)
  if (error) return { error }
  return kind === 'sticker' ? prepareSticker(picked) : { file: picked }
}

/** Abre a galeria sem cortar (o corte tiraria a animação do GIF). */
async function pickImage(): Promise<PickedImage | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 1 })
  const asset = result.canceled ? undefined : result.assets[0]
  return asset ? { uri: asset.uri, name: asset.fileName ?? 'imagem.png', mimeType: asset.mimeType ?? 'image/png', size: asset.fileSize } : null
}

/** "Novo emoji" ou "Nova figurinha": imagem da galeria e nome, enviados ao servidor. */
export function UploadExpressionSheet({ kind, upload, onClose }: { kind: ManagedKind; upload: (name: string, file: PickedImage) => Promise<void>; onClose: () => void }) {
  const copy = COPY[kind]
  const [file, setFile] = useState<PickedImage | null>(null)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const choose = async (): Promise<void> => {
    const picked = await pickImage()
    if (!picked) return
    const ready = await prepare(kind, picked)
    if ('error' in ready) return setError(ready.error)
    setError(null)
    setFile(ready.file)
    setName((current) => current || nameFrom(kind, picked.name))
  }
  const send = async (): Promise<void> => {
    const invalid = formErrorOf(kind, file, name)
    if (invalid || !file) return setError(invalid)
    setSending(true)
    try {
      await upload(kind === 'sticker' ? name.trim() : name, file)
      if (kind === 'sticker') showToast('Figurinha adicionada com sucesso!')
      onClose()
    } catch (err) {
      setError(kind === 'emoji' ? uploadErrorMessage(err) : err instanceof Error && err.message ? err.message : 'Não foi possível enviar a figurinha.')
      setSending(false)
    }
  }
  return (
    <ModalSheet title={copy.title} onClose={sending ? undefined : onClose}>
      <View style={styles.form}>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Pressable accessibilityRole="button" accessibilityLabel={file ? 'Trocar imagem' : 'Escolher imagem'} onPress={() => void choose()} style={({ pressed }) => [styles.picker, pressed && styles.pressed]}>
          {file ? <Image source={{ uri: file.uri }} style={styles.preview} resizeMode="contain" /> : <Text style={styles.pick}>Escolher imagem</Text>}
        </Pressable>
        <Text style={styles.hint}>{copy.hint}</Text>
        <Input label={copy.label} value={name} onChangeText={setName} placeholder={copy.placeholder} maxLength={32} autoCapitalize="none" autoCorrect={false} />
        <View style={styles.actions}>
          <Button title="Cancelar" variant="secondary" onPress={onClose} disabled={sending} />
          <Button title="Enviar" onPress={() => void send()} disabled={sending || !file || !name.trim()} loading={sending} />
        </View>
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  form: { gap: spacing.md },
  error: { color: colors.textDanger, fontSize: fontSize.sm, padding: spacing.sm, borderRadius: radius.md, backgroundColor: 'rgba(255,160,155,0.1)' },
  picker: { height: 128, alignItems: 'center', justifyContent: 'center', borderRadius: radius.lg, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.borderStrong },
  pressed: { opacity: 0.75 },
  preview: { width: 112, height: 112 },
  pick: { color: colors.textBrand, fontSize: fontSize.md, fontWeight: '600' },
  hint: { color: colors.textMuted, fontSize: fontSize.xs },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm }
})
