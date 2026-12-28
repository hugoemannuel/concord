import { useState } from 'react'
import { showToast } from '../../../../shared/store/toastStore'
import { Banner } from '../../../../shared/ui/Banner'
import { Button } from '../../../../shared/ui/Button'
import { Input } from '../../../../shared/ui/Input'
import { updateBot, type Bot } from '../../api/bots'
import { useBusy } from '../../hooks/useBusy'
import { useMyBotsStore } from '../../store/myBotsStore'
import { CopyBox } from '../CopyBox'
import { Panel } from '../Panel'

/** O endereço que recebe os comandos do bot, para quem tem um servidor na internet. */
export function InteractionsPanel({ bot }: { bot: Bot }) {
  const saved = bot.interactions_url ?? ''
  const [url, setUrl] = useState(saved)
  const { busy, run } = useBusy()
  const save = (): void =>
    void run(async () => {
      const next = await updateBot(bot.id, { interactions_url: url.trim() })
      useMyBotsStore.getState().replace(next)
      showToast(next.interactions_url ? 'Endereço salvo.' : 'Endereço tirado.')
    })
  return (
    <Panel title="Receber comandos por HTTP" hint="Para quem tem um servidor na internet: a Salinha manda cada comando para este endereço, assinado com a chave abaixo. Vazio, o bot recebe pela conexão normal.">
      {bot.interactions_disabled_at ? <Banner message={`Este endereço falhou muitas vezes seguidas e foi desligado. ${bot.interactions_error ?? ''} Arrume e salve de novo para religar.`.replace('  ', ' ')} /> : null}
      <Input label="Endereço dos comandos" placeholder="https://" value={url} onChangeText={setUrl} keyboardType="url" autoCapitalize="none" autoCorrect={false} autoComplete="off" />
      <Button title="Salvar" variant="secondary" loading={busy} disabled={!bot.interactions_disabled_at && url.trim() === saved} onPress={save} />
      <CopyBox label="Chave pública" value={bot.public_key} copyLabel="Copiar chave" />
    </Panel>
  )
}
