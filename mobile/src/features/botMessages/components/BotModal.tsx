import { useEffect, useState } from 'react'
import { BackHandler, Keyboard, StyleSheet, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors, fontSize } from '../../../shared/theme/tokens'
import { Banner } from '../../../shared/ui/Banner'
import { Button } from '../../../shared/ui/Button'
import { BotScreenFrame } from '../../bots/components/BotScreenFrame'
import { useFieldRefs, type FieldRefs } from '../hooks/useFieldRefs'
import { modalErrors, modalMaxLength } from '../lib/modalForm'
import type { ModalField } from '../lib/types'
import { useInteractionStore, type OpenModal } from '../store/interactionStore'
import { FieldShell, fieldName, inputStyles } from './FieldShell'

interface ModalInputProps {
  field: ModalField
  value: string
  error?: string
  refs: FieldRefs
  last: boolean
  onChange: (value: string) => void
  /** "Próximo" (ou "Enviar", no último) no teclado. */
  onNext: () => void
}

function ModalInput({ field, value, error, refs, last, onChange, onNext }: ModalInputProps) {
  const long = field.style === 'long'
  return (
    <FieldShell label={field.label} required={field.required} error={error}>
      <TextInput
        ref={refs.register(field.id)}
        accessibilityLabel={fieldName(field.label, field.required)}
        value={value}
        placeholder={field.placeholder}
        placeholderTextColor={colors.textFaint}
        maxLength={modalMaxLength(field)}
        multiline={long}
        // No texto longo o Enter quebra a linha.
        returnKeyType={long ? undefined : last ? 'send' : 'next'}
        submitBehavior={long ? 'newline' : 'submit'}
        onChangeText={onChange}
        onSubmitEditing={long ? undefined : onNext}
        style={[inputStyles.input, long && inputStyles.long, error ? inputStyles.wrong : null]}
      />
    </FieldShell>
  )
}

/** O formulário do modal; o que a pessoa escreveu fica enquanto ele estiver aberto. */
function ModalForm({ modal }: { modal: OpenModal }) {
  const { fields, fieldErrors } = modal
  const refs = useFieldRefs()
  const [values, setValues] = useState<Record<string, string>>({})
  const [missing, setMissing] = useState<Record<string, string>>({})
  const errors = { ...fieldErrors, ...missing }

  // O servidor recusou um campo: o cursor vai para ele.
  useEffect(() => {
    const [refused] = Object.keys(fieldErrors)
    if (refused) refs.focus(refused)
  }, [fieldErrors, refs])

  const submit = (): void => {
    const found = modalErrors(fields, values)
    setMissing(found)
    const first = fields.find((f) => found[f.id])
    if (first) refs.focus(first.id)
    else void useInteractionStore.getState().submitModal(Object.fromEntries(fields.map((f) => [f.id, values[f.id] ?? ''])))
  }

  return (
    <>
      {fields.map((field, i) => (
        <ModalInput
          key={field.id}
          field={field}
          value={values[field.id] ?? ''}
          error={errors[field.id]}
          refs={refs}
          last={i === fields.length - 1}
          onChange={(value) => setValues((v) => ({ ...v, [field.id]: value }))}
          onNext={() => (i === fields.length - 1 ? submit() : void refs.focus(fields[i + 1].id))}
        />
      ))}
      <Text style={styles.note}>O que você escrever vai para o bot {modal.bot.display_name}. Nunca escreva senhas.</Text>
      {modal.error ? <Banner message={modal.error} /> : null}
      <Button title="Enviar" loading={modal.status === 'sending'} onPress={submit} />
    </>
  )
}

/**
 * O modal que um bot abriu, em tela cheia por cima do app. Não usa o Modal do Android: a janela dele não encolhe com o
 * teclado, e o campo ficaria atrás.
 */
export function BotModal() {
  const modal = useInteractionStore((s) => s.modal)
  const insets = useSafeAreaInsets()
  const open = modal !== null
  const close = useInteractionStore.getState().closeModal
  useEffect(() => {
    if (!open) return
    // O campo de mensagem ficou por baixo: o teclado dele não fica aberto.
    Keyboard.dismiss()
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      close()
      return true
    })
    return () => sub.remove()
  }, [open, close])
  if (!modal) return null
  return (
    <View accessibilityViewIsModal style={[styles.overlay, { top: insets.top, bottom: insets.bottom }]}>
      <BotScreenFrame title={modal.title || modal.bot.display_name} onBack={close}>
        <ModalForm key={modal.interactionId} modal={modal} />
      </BotScreenFrame>
    </View>
  )
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', left: 0, right: 0 },
  note: { color: colors.textMuted, fontSize: fontSize.xs }
})
