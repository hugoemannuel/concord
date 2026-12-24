import { useState } from 'react'
import { Button } from '../../../../shared/ui/Button'
import { Input } from '../../../../shared/ui/Input'
import { MAX_DISPLAY_NAME } from '../../../profile/lib/profileValidation'
import { useBusy } from '../../hooks/useBusy'
import { botNameError } from '../../lib/botText'
import { useMyBotsStore } from '../../store/myBotsStore'
import { Panel } from '../Panel'

/** Criar um bot: só o nome. O resto dá para mudar depois. */
export function CreateBotForm({ first, onCreated }: { first: boolean; onCreated: (botId: string) => void }) {
  const [name, setName] = useState('')
  const [touched, setTouched] = useState(false)
  const { busy, run } = useBusy()
  const error = botNameError(name)
  const submit = (): void => {
    setTouched(true)
    if (error) return
    void run(async () => {
      const bot = await useMyBotsStore.getState().create(name)
      setName('')
      setTouched(false)
      onCreated(bot.id)
    })
  }
  return (
    <Panel title={first ? 'Crie o seu primeiro bot' : 'Criar bot'} hint="Dê um nome e pronto. A foto e a descrição você escolhe em seguida.">
      <Input label="Nome do bot" placeholder="ex.: Recepção da turma" value={name} maxLength={MAX_DISPLAY_NAME} error={touched ? error : null} returnKeyType="done" onChangeText={setName} onSubmitEditing={submit} />
      <Button title="Criar bot" loading={busy} onPress={submit} />
    </Panel>
  )
}
