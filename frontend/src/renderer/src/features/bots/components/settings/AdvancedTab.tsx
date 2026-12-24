import { useState } from 'react'
import { showToast } from '../../../../shared/store/toastStore'
import Button from '../../../../shared/ui/Button'
import Input from '../../../../shared/ui/Input'
import ConfirmModal from '../../../friends/components/ConfirmModal'
import { newBotToken, updateBot, type Bot } from '../../api/bots'
import { useBusy } from '../../hooks/useBusy'
import { orToast } from '../../lib/botErrors'
import { DEV_DOCS_URL } from '../../lib/devLinks'
import { serverCountText } from '../../lib/listingView'
import { useMyBotsStore } from '../../store/myBotsStore'
import CopyField from '../CopyField'
import Panel from '../Panel'
import TokenBox from '../TokenBox'

function TokenPanel({ bot }: { bot: Bot }): React.JSX.Element {
  const token = useMyBotsStore((s) => s.tokens[bot.id])
  const [asking, setAsking] = useState(false)
  const rotate = async (): Promise<void> => {
    await orToast(async () => {
      const fresh = await newBotToken(bot.id)
      useMyBotsStore.getState().keepToken(bot.id, fresh.token)
    })
  }
  return (
    <>
      {token && <TokenBox token={token} />}
      <Panel title="Token" hint="A senha que um programa usa para entrar como o bot. Bot sem código não precisa dela.">
        <Button variant="secondary" className="self-start" onClick={() => setAsking(true)}>
          Gerar novo token
        </Button>
      </Panel>
      <ConfirmModal
        open={asking}
        title="Gerar novo token"
        confirmLabel="Gerar novo"
        onClose={() => setAsking(false)}
        onConfirm={rotate}
      >
        O token de agora para de valer na hora. Se um programa usa este bot, ele se desconecta até você trocar o token
        lá.
      </ConfirmModal>
    </>
  )
}

function InteractionsPanel({ bot }: { bot: Bot }): React.JSX.Element {
  const [url, setUrl] = useState(bot.interactions_url ?? '')
  const { busy, run } = useBusy()
  const save = (e: React.FormEvent): void => {
    e.preventDefault()
    void run(async () => {
      const saved = await updateBot(bot.id, { interactions_url: url.trim() })
      useMyBotsStore.getState().replace(saved)
      showToast.success(saved.interactions_url ? 'Endereço salvo.' : 'Endereço tirado.')
    })
  }
  return (
    <Panel
      title="Receber comandos por HTTP"
      hint="Para quem tem um servidor na internet: a Salinha manda cada comando para este endereço, assinado com a chave abaixo. Vazio, o bot recebe pela conexão normal."
    >
      {bot.interactions_disabled_at && (
        <p role="alert" className="break-words rounded-lg bg-danger/10 px-3 py-2 text-ds-sm text-danger">
          Este endereço falhou muitas vezes seguidas e foi desligado. {bot.interactions_error} Arrume e salve de novo
          para religar.
        </p>
      )}
      <form onSubmit={save} className="flex flex-col gap-2 sm:flex-row">
        <Input
          type="url"
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          aria-label="Endereço dos comandos"
          placeholder="https://"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
        <Button
          type="submit"
          variant="secondary"
          className="shrink-0"
          loading={busy}
          disabled={!bot.interactions_disabled_at && url.trim() === (bot.interactions_url ?? '')}
        >
          Salvar
        </Button>
      </form>
      <CopyField label="Chave pública" value={bot.public_key} copyLabel="Copiar chave" />
    </Panel>
  )
}

function DeletePanel({ bot }: { bot: Bot }): React.JSX.Element {
  const [asking, setAsking] = useState(false)
  return (
    <Panel title="Apagar bot" tone="border-danger/40 bg-danger/5">
      <Button variant="danger" className="self-start" onClick={() => setAsking(true)}>
        Apagar {bot.name}
      </Button>
      <ConfirmModal
        open={asking}
        title={`Apagar ${bot.name}`}
        confirmLabel="Apagar bot"
        onClose={() => setAsking(false)}
        onConfirm={async () => {
          if (await orToast(() => useMyBotsStore.getState().remove(bot.id))) showToast.success('Bot apagado.')
        }}
      >
        {serverCountText(bot.server_count)}. Ele sai de todos, o token para de valer e não dá para desfazer. As mensagens
        que ele mandou continuam, sem o nome dele.
      </ConfirmModal>
    </Panel>
  )
}

/** Token, id, endereço HTTP e apagar: o que só interessa a quem programa, e o fim. */
export default function AdvancedTab({ bot }: { bot: Bot }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <TokenPanel bot={bot} />
      <Panel
        title="Id do bot"
        hint={
          <>
            Usado pela API.{' '}
            <a href={DEV_DOCS_URL} target="_blank" rel="noopener noreferrer" className="text-link hover:underline">
              Ver a documentação
            </a>
          </>
        }
      >
        <CopyField label="Id do bot" value={bot.id} copyLabel="Copiar id" />
      </Panel>
      <InteractionsPanel bot={bot} />
      <DeletePanel bot={bot} />
    </div>
  )
}
