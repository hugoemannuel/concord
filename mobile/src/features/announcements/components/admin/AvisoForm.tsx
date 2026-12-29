import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import type { UploadFile } from '../../../../shared/api/upload'
import { showToast } from '../../../../shared/store/toastStore'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { Input } from '../../../../shared/ui/Input'
import { SelectField } from '../../../../shared/ui/SelectField'
import { TextAreaField } from '../../../team/components/kit/Fields'
import { DAYS_OPTIONS, DESTINATIONS, draftProblem, LINK_DESTINATION, MAX_BUTTON, MAX_TEXT, MAX_TITLE, type AvisoDraft } from '../../lib/avisoDraft'
import { pickAvisoImage } from '../../lib/pickAvisoImage'

const DAYS = DAYS_OPTIONS.map((d) => ({ value: String(d), label: d === 1 ? '1 dia' : `${d} dias` }))

interface AvisoFormProps {
  draft: AvisoDraft
  onChange: (patch: Partial<AvisoDraft>) => void
  image: UploadFile | null
  onImage: (image: UploadFile | null) => void
  sending: boolean
  onSubmit: () => void
  /** Antes dos campos: para quem vai. */
  target?: ReactNode
  titleLabel?: string
  textLabel?: string
  onCancel?: () => void
}

/** Para onde o botão do aviso leva e o que está escrito nele. */
function ButtonFields({ draft, onChange }: Pick<AvisoFormProps, 'draft' | 'onChange'>) {
  return (
    <>
      <SelectField label="O botão leva para" value={draft.destination} options={[...DESTINATIONS]} onChange={(destination) => onChange({ destination })} />
      {draft.destination === LINK_DESTINATION ? (
        <Input label="Link" value={draft.link} placeholder="https://" keyboardType="url" autoCapitalize="none" autoCorrect={false} onChangeText={(link) => onChange({ link })} />
      ) : null}
      {draft.destination ? <Input label="Texto do botão" value={draft.buttonLabel} maxLength={MAX_BUTTON} onChangeText={(buttonLabel) => onChange({ buttonLabel })} /> : null}
    </>
  )
}

function ImageField({ image, onImage }: Pick<AvisoFormProps, 'image' | 'onImage'>) {
  const pick = async (): Promise<void> => {
    const picked = await pickAvisoImage()
    if (!picked) return
    if ('error' in picked) showToast(picked.error, 'error')
    else onImage(picked.image)
  }
  return (
    <View style={styles.row}>
      <Button title={image ? 'Trocar imagem' : 'Adicionar imagem (opcional)'} variant="secondary" onPress={() => void pick()} />
      {image ? <Button title="Remover imagem" variant="secondary" onPress={() => onImage(null)} /> : null}
    </View>
  )
}

/** Os campos do aviso novo e o que ainda falta para enviar. */
export function AvisoForm({ draft, onChange, image, onImage, sending, onSubmit, target, titleLabel = 'Título', textLabel = 'Texto', onCancel }: AvisoFormProps) {
  const problem = draftProblem(draft)
  return (
    <>
      {target}
      <Input label={titleLabel} value={draft.title} maxLength={MAX_TITLE} onChangeText={(title) => onChange({ title })} />
      <TextAreaField label={textLabel} value={draft.text} max={MAX_TEXT} onChange={(text) => onChange({ text })} />
      <ButtonFields draft={draft} onChange={onChange} />
      <SelectField label="Fica no ar por" value={String(draft.days)} options={DAYS} onChange={(days) => onChange({ days: Number(days) })} />
      <ImageField image={image} onImage={onImage} />
      {problem ? <Text style={styles.problem}>{problem}</Text> : null}
      <Button title="Enviar aviso" disabled={problem !== null} loading={sending} onPress={onSubmit} />
      {onCancel ? <Button title="Cancelar" variant="secondary" disabled={sending} onPress={onCancel} /> : null}
    </>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  problem: { color: colors.textMuted, fontSize: fontSize.sm }
})
