import { useState } from 'react'
import Button from '../../../../shared/ui/Button'
import Input from '../../../../shared/ui/Input'
import { MAX_DISPLAY_NAME } from '../../../profile/lib/profileValidation'
import { useBusy } from '../../hooks/useBusy'
import { botNameError } from '../../lib/botDraft'
import { useBotsPageStore } from '../../store/botsPageStore'
import { useMyBotsStore } from '../../store/myBotsStore'
import Panel from '../Panel'

/** Criar um bot: só o nome. O resto dá para mudar depois. */
export default function CreateBotForm({
  first,
  onCancel
}: {
  /** O primeiro bot da pessoa. */
  first: boolean
  onCancel?: () => void
}): React.JSX.Element {
  const [name, setName] = useState('')
  const [touched, setTouched] = useState(false)
  const { busy, run } = useBusy()
  const error = botNameError(name)

  const submit = (e: React.FormEvent): void => {
    e.preventDefault()
    setTouched(true)
    if (error) return
    void run(async () => {
      const bot = await useMyBotsStore.getState().create(name)
      useBotsPageStore.getState().openBot(bot.id)
    })
  }

  return (
    <Panel
      title={first ? 'Crie o seu primeiro bot' : 'Criar bot'}
      hint="Dê um nome e pronto. Foto, descrição e o que ele faz você escolhe em seguida."
    >
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <Input
          label="Nome do bot"
          placeholder="ex.: Recepção da turma"
          value={name}
          maxLength={MAX_DISPLAY_NAME}
          error={touched ? error : null}
          autoFocus
          autoComplete="off"
          onChange={(e) => setName(e.target.value)}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" loading={busy}>
            Criar bot
          </Button>
          {onCancel && (
            <Button type="button" variant="ghost" onClick={onCancel}>
              Cancelar
            </Button>
          )}
        </div>
      </form>
    </Panel>
  )
}
