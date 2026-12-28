import { useState } from 'react'
import { Button } from '../../../../shared/ui/Button'
import { ConfirmSheet } from '../../../../shared/ui/ConfirmSheet'
import { newBotToken, type Bot } from '../../api/bots'
import { orToast } from '../../lib/botErrors'
import { useMyBotsStore } from '../../store/myBotsStore'
import { Panel } from '../Panel'
import { TokenBox } from '../TokenBox'

/** O token recém-criado, se houver, e trocar por outro: o antigo para de valer na hora. */
export function BotTokenPanel({ bot }: { bot: Bot }) {
  const token = useMyBotsStore((s) => s.tokens[bot.id])
  const [asking, setAsking] = useState(false)
  const rotate = async (): Promise<void> => {
    await orToast(async () => useMyBotsStore.getState().keepToken(bot.id, (await newBotToken(bot.id)).token))
  }
  return (
    <>
      {token ? <TokenBox token={token} /> : null}
      <Panel title="Token" hint="A senha que um programa usa para entrar como o bot. Bot sem código não precisa dela.">
        <Button title="Gerar novo token" variant="secondary" onPress={() => setAsking(true)} />
        {asking ? (
          <ConfirmSheet title="Gerar novo token" confirmLabel="Gerar novo" onClose={() => setAsking(false)} onConfirm={rotate}>
            O token de agora para de valer na hora. Se um programa usa este bot, ele se desconecta até você trocar o token lá.
          </ConfirmSheet>
        ) : null}
      </Panel>
    </>
  )
}
