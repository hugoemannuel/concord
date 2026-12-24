import { useEffect, useState } from 'react'
import Button from '../../../../shared/ui/Button'
import Input from '../../../../shared/ui/Input'
import SectionHeader from '../../../../shared/ui/SectionHeader'
import { useServerSettingsStore } from '../../../servers/store/serverSettingsStore'
import { useServerStore } from '../../../servers/store/serverStore'
import { useSettingsStore } from '../../../settings/store/settingsStore'
import { listInstalledBots, type InstalledBot } from '../../api/bots'
import { useLoad } from '../../hooks/useLoad'
import { botIdFromInput } from '../../lib/addBotLink'
import { useAddBotStore } from '../../store/addBotStore'
import BotDirectory from '../directory/BotDirectory'
import LoadGate from '../LoadGate'
import InstalledBotRow from './InstalledBotRow'

/** "Tem o link de um bot?": cola e abre a confirmação já com este servidor. */
function AddByLink({ serverId }: { serverId: string }): React.JSX.Element {
  const [text, setText] = useState('')
  const [wrong, setWrong] = useState(false)
  const submit = (e: React.FormEvent): void => {
    e.preventDefault()
    const id = botIdFromInput(text)
    setWrong(!id)
    if (!id) return
    setText('')
    useAddBotStore.getState().open(id, serverId)
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row sm:items-end">
      <Input
        label="Link do bot"
        placeholder="https://…/bots/…/adicionar"
        inputMode="url"
        autoComplete="off"
        spellCheck={false}
        value={text}
        error={wrong ? 'Não é um link de bot.' : null}
        onChange={(e) => setText(e.target.value)}
      />
      <Button type="submit" variant="secondary" className="shrink-0" disabled={!text.trim()}>
        Adicionar pelo link
      </Button>
    </form>
  )
}

function InstalledList({
  serverId,
  list,
  onChange
}: {
  serverId: string
  list: InstalledBot[]
  onChange: (next: (list: InstalledBot[]) => InstalledBot[]) => void
}): React.JSX.Element {
  if (list.length === 0) {
    return (
      <p className="rounded-lg border border-subtle px-4 py-6 text-center text-ds-sm text-muted">
        Nenhum bot neste servidor ainda.
      </p>
    )
  }
  return (
    <ul className="flex flex-col gap-2">
      {list.map((item) => (
        <InstalledBotRow
          key={item.bot.id}
          serverId={serverId}
          item={item}
          onSaved={(saved) => onChange((now) => now.map((i) => (i.bot.id === saved.bot.id ? saved : i)))}
          onRemoved={(id) => onChange((now) => now.filter((i) => i.bot.id !== id))}
        />
      ))}
    </ul>
  )
}

/** Fecha as configurações do servidor e abre as da pessoa em "Bots e API". */
function openMyBots(): void {
  useServerSettingsStore.getState().close()
  useSettingsStore.getState().openSettings('bots')
}

/** Configurações do servidor → Bots: os instalados e como pôr mais um. */
export default function ServerBotsSection(): React.JSX.Element | null {
  const serverId = useServerStore((s) => s.currentServer?.id ?? null)
  const version = useAddBotStore((s) => s.version)
  const installed = useLoad(serverId, () => listInstalledBots(serverId ?? ''))
  const { reload } = installed
  useEffect(() => {
    if (version > 0) reload()
  }, [version, reload])
  if (!serverId) return null

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <SectionHeader as="h2">Neste servidor</SectionHeader>
        <LoadGate state={installed} failedText="Não foi possível carregar os bots deste servidor.">
          {(list) => <InstalledList serverId={serverId} list={list} onChange={installed.change} />}
        </LoadGate>
      </section>
      <section className="flex flex-col gap-3">
        <SectionHeader as="h2">Adicionar um bot</SectionHeader>
        <AddByLink serverId={serverId} />
        <p className="text-ds-sm text-muted">
          Quer um só seu?{' '}
          <button type="button" onClick={openMyBots} className="focus-ring cursor-pointer rounded text-link hover:underline">
            Crie o seu bot
          </button>{' '}
          em menos de um minuto, sem programar.
        </p>
      </section>
      <section className="flex flex-col gap-3">
        <SectionHeader as="h2">Vitrine</SectionHeader>
        <BotDirectory serverId={serverId} />
      </section>
    </div>
  )
}
