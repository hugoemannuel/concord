import { useId, useRef, type ReactNode } from 'react'
import Button from '../../../shared/ui/Button'
import Input from '../../../shared/ui/Input'
import { ImageAddIcon } from '../../../shared/ui/icons'
import { IMAGE_ACCEPT } from '../../proposals/lib/proposals'
import { DAYS_OPTIONS, LINK_DESTINATION, MAX_BUTTON, MAX_TEXT, MAX_TITLE, SCREENS, type AvisoDraft } from '../lib/avisos'

interface FieldsProps {
  draft: AvisoDraft
  onChange(patch: Partial<AvisoDraft>): void
  titleLabel?: string
  textLabel?: string
  targetSlot?: ReactNode
}

const LABEL = 'text-ds-sm font-medium text-secondary'

const daysLabel = (days: number): string => (days === 1 ? '1 dia' : `${days} dias`)

function ButtonFields({ draft, onChange }: FieldsProps): React.JSX.Element {
  const id = useId()
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={id} className={LABEL}>
          O botão leva para
        </label>
        <select
          id={id}
          value={draft.destination}
          className="glass-input"
          onChange={(e) => onChange({ destination: e.target.value })}
        >
          <option value="">Sem botão</option>
          {SCREENS.map((s) => (
            <option key={s.target} value={s.target}>
              {s.label}
            </option>
          ))}
          <option value={LINK_DESTINATION}>Um link</option>
        </select>
      </div>
      {draft.destination === LINK_DESTINATION && (
        <Input
          label="Link"
          type="url"
          value={draft.link}
          placeholder="https://"
          onChange={(e) => onChange({ link: e.target.value })}
        />
      )}
      {draft.destination && (
        <Input
          label="Texto do botão"
          value={draft.buttonLabel}
          maxLength={MAX_BUTTON}
          onChange={(e) => onChange({ buttonLabel: e.target.value })}
        />
      )}
    </>
  )
}

/** Os campos do aviso, sem a imagem e sem o envio. */
export function AvisoFields({
  draft,
  onChange,
  titleLabel = 'Título',
  textLabel = 'Texto',
  targetSlot
}: FieldsProps): React.JSX.Element {
  const textId = useId()
  const daysId = useId()
  return (
    <>
      {targetSlot}
      <Input
        label={titleLabel}
        value={draft.title}
        maxLength={MAX_TITLE}
        onChange={(e) => onChange({ title: e.target.value })}
      />
      <div className="flex flex-col gap-1.5">
        <label htmlFor={textId} className={LABEL}>
          {textLabel}
        </label>
        <textarea
          id={textId}
          value={draft.text}
          maxLength={MAX_TEXT}
          rows={5}
          className="glass-input w-full resize-y"
          onChange={(e) => onChange({ text: e.target.value })}
        />
        <span className="self-end text-ds-xs text-muted">
          {draft.text.length}/{MAX_TEXT}
        </span>
      </div>
      <ButtonFields draft={draft} onChange={onChange} />
      <div className="flex flex-col gap-1.5">
        <label htmlFor={daysId} className={LABEL}>
          Fica no ar por
        </label>
        <select
          id={daysId}
          value={draft.days}
          className="glass-input"
          onChange={(e) => onChange({ days: Number(e.target.value) })}
        >
          {DAYS_OPTIONS.map((d) => (
            <option key={d} value={d}>
              {daysLabel(d)}
            </option>
          ))}
        </select>
      </div>
    </>
  )
}

function ImageField({ image, onPick }: { image: File | null; onPick(file: File | null): void }): React.JSX.Element {
  const input = useRef<HTMLInputElement>(null)
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" variant="ghost" icon={ImageAddIcon} onClick={() => input.current?.click()}>
        {image ? 'Trocar imagem' : 'Adicionar imagem (opcional)'}
      </Button>
      {image && (
        <Button type="button" variant="ghost" onClick={() => onPick(null)}>
          Remover imagem
        </Button>
      )}
      <input
        ref={input}
        type="file"
        accept={IMAGE_ACCEPT}
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) onPick(file)
          e.target.value = ''
        }}
      />
    </div>
  )
}

interface FormProps extends FieldsProps {
  image: File | null
  onPickImage(file: File | null): void
  /** Por que ainda não dá para enviar; null = pode. */
  problem: string | null
  sending: boolean
  submitLabel?: string
  onCancel?: () => void
  onSubmit(): void
}

function AvisoForm({
  image,
  onPickImage,
  problem,
  sending,
  submitLabel = 'Enviar aviso',
  onCancel,
  onSubmit,
  ...fields
}: FormProps): React.JSX.Element {
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (!problem) onSubmit()
      }}
    >
      <AvisoFields {...fields} />
      <ImageField image={image} onPick={onPickImage} />
      <div className="flex flex-wrap items-center justify-end gap-3">
        {problem && <p className="text-ds-sm text-muted">{problem}</p>}
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel} disabled={sending}>
            Cancelar
          </Button>
        )}
        <Button type="submit" disabled={problem !== null} loading={sending}>
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}

export default AvisoForm
