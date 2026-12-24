import { useEffect, useId } from 'react'
import Avatar from '../../../shared/ui/Avatar'
import Button from '../../../shared/ui/Button'
import CloseButton from '../../../shared/ui/CloseButton'
import type { CommandForm } from '../store/commandFormStore'
import { useCommandForm } from '../hooks/useCommandForm'
import OptionField from './OptionField'
import OptionPickerList from './OptionPickerList'

const EMPTY = { text: '' }

/**
 * Preenchimento de um comando de bot, no lugar do campo de mensagem: um campo
 * por opção. Enter vai ao próximo que falta e, no fim, manda; Esc volta.
 */
export default function CommandFormCard({
  room,
  serverId,
  form
}: {
  room: string
  serverId?: string
  form: CommandForm
}): React.JSX.Element {
  const controls = useCommandForm(room, serverId, form)
  const { formRef, options } = controls
  const id = useId()
  const { bot, command } = form

  // Abriu: o cursor já vai para o primeiro campo (ou o botão, sem opções).
  useEffect(() => {
    formRef.current?.querySelector<HTMLElement>('[data-option], [type="submit"]')?.focus()
  }, [formRef])

  return (
    <form
      ref={formRef}
      noValidate
      aria-labelledby={`${id}-titulo`}
      onKeyDown={controls.onFormKey}
      onSubmit={(e) => {
        e.preventDefault()
        void controls.submit()
      }}
      className="relative flex flex-col gap-3 rounded-xl border border-normal bg-input p-3"
    >
      <OptionPickerList controls={controls} />
      <div className="flex min-w-0 items-start gap-2">
        <Avatar name={bot.display_name} avatarUrl={bot.avatar_url} size={32} />
        <div className="min-w-0 flex-1">
          <p id={`${id}-titulo`} className="flex min-w-0 flex-wrap items-baseline gap-x-2 text-ds-sm">
            <span className="min-w-0 break-words font-semibold text-strong">/{command.name}</span>
            <span className="min-w-0 truncate text-ds-xs text-muted">{bot.display_name}</span>
          </p>
          {command.description && (
            <p className="line-clamp-2 break-words text-ds-xs text-muted">{command.description}</p>
          )}
        </div>
        <CloseButton label="Cancelar comando" onClick={controls.close} />
      </div>
      {options.length > 0 && (
        // A folga em volta deixa o anel de foco inteiro à vista dentro da rolagem.
        <div className="-m-1 grid max-h-[min(45dvh,22rem)] gap-3 overflow-y-auto overscroll-contain p-1 sm:grid-cols-2">
          {options.map((option) => (
            <OptionField
              key={option.name}
              id={`${id}-${option.name}`}
              option={option}
              value={form.draft[option.name] ?? EMPTY}
              error={form.errors[option.name]}
              controls={controls}
            />
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <p role="alert" className="min-w-0 flex-1 text-ds-sm text-danger">
          {form.error}
        </p>
        <Button type="submit" loading={form.sending} className="max-sm:w-full">
          Usar comando
        </Button>
      </div>
    </form>
  )
}
