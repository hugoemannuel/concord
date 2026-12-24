import { useEffect, useId, useRef, useState } from 'react'
import Button from '../../../shared/ui/Button'
import Modal from '../../../shared/ui/Modal'
import { describedBy } from '../lib/fieldIds'
import { modalErrors, modalMaxLength } from '../lib/modalForm'
import type { ModalField } from '../lib/types'
import { useInteractionStore, type OpenModal } from '../store/interactionStore'
import FieldShell from './FieldShell'

function ModalInput({
  id,
  field,
  value,
  error,
  onChange
}: {
  id: string
  field: ModalField
  value: string
  error?: string
  onChange: (value: string) => void
}): React.JSX.Element {
  const props = {
    id,
    name: field.id,
    value,
    placeholder: field.placeholder,
    maxLength: modalMaxLength(field),
    autoComplete: 'off',
    'aria-required': field.required || undefined,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy(id, { error }),
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(e.target.value)
  }
  return field.style === 'long' ? (
    <textarea rows={4} {...props} className="glass-input resize-y" />
  ) : (
    <input type="text" {...props} className="glass-input" />
  )
}

/** O formulário do modal; o que a pessoa escreveu fica enquanto ele estiver aberto. */
function ModalForm({ modal }: { modal: OpenModal }): React.JSX.Element {
  const { submitModal, closeModal } = useInteractionStore.getState()
  const baseId = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const [values, setValues] = useState<Record<string, string>>({})
  const [missing, setMissing] = useState<Record<string, string>>({})
  const errors = { ...modal.fieldErrors, ...missing }

  const focusField = (id: string): void =>
    formRef.current?.querySelector<HTMLElement>(`[name="${CSS.escape(id)}"]`)?.focus()
  // Abriu: o cursor vai para o primeiro campo (sem isto, Enter apertaria o X). O
  // Modal guardaria este campo como o foco anterior, então quem o devolve é aqui.
  useEffect(() => {
    const before = document.activeElement
    formRef.current?.querySelector<HTMLElement>('[name]')?.focus()
    return () => {
      if (before instanceof HTMLElement) before.focus()
    }
  }, [])
  // O servidor recusou um campo: o foco vai para ele, e o leitor de tela lê o motivo.
  useEffect(() => {
    const [refused] = Object.keys(modal.fieldErrors)
    if (refused) focusField(refused)
  }, [modal.fieldErrors])

  const submit = (e: React.FormEvent): void => {
    e.preventDefault()
    const found = modalErrors(modal.fields, values)
    setMissing(found)
    const first = modal.fields.find((f) => found[f.id])
    if (first) focusField(first.id)
    else void submitModal(Object.fromEntries(modal.fields.map((f) => [f.id, values[f.id] ?? ''])))
  }

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="flex flex-col gap-4">
      {modal.fields.map((field) => (
        <FieldShell
          key={field.id}
          id={baseId + field.id}
          label={field.label}
          required={field.required}
          error={errors[field.id]}
        >
          <ModalInput
            id={baseId + field.id}
            field={field}
            value={values[field.id] ?? ''}
            error={errors[field.id]}
            onChange={(value) => setValues((v) => ({ ...v, [field.id]: value }))}
          />
        </FieldShell>
      ))}
      <p className="text-ds-xs text-muted">
        O que você escrever vai para o bot {modal.bot.display_name}. Nunca escreva senhas.
      </p>
      <p role="alert" className="text-ds-sm text-danger empty:hidden">
        {modal.error}
      </p>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="ghost" onClick={closeModal}>
          Cancelar
        </Button>
        <Button type="submit" loading={modal.status === 'sending'}>
          Enviar
        </Button>
      </div>
    </form>
  )
}

/** O modal que um bot abriu. */
export default function BotModal(): React.JSX.Element | null {
  const modal = useInteractionStore((s) => s.modal)
  if (!modal) return null
  return (
    <Modal open title={modal.title || modal.bot.display_name} onClose={useInteractionStore.getState().closeModal}>
      <ModalForm key={modal.interactionId} modal={modal} />
    </Modal>
  )
}
