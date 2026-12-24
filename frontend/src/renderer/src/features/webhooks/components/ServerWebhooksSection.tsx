import { useEffect, useState } from 'react'
import Avatar from '../../../shared/ui/Avatar'
import Button from '../../../shared/ui/Button'
import { ChevronDownIcon, ChevronUpIcon, PlusIcon } from '../../../shared/ui/icons'
import Input from '../../../shared/ui/Input'
import DevDocsLink from '../../bots/components/DevDocsLink'
import LoadGate from '../../bots/components/LoadGate'
import { useLoad } from '../../bots/hooks/useLoad'
import type { Channel } from '../../servers/api/channels'
import { useServerStore } from '../../servers/store/serverStore'
import { createWebhook, listServerWebhooks, type Webhook } from '../api/webhooks'
import { orWebhookToast } from '../lib/webhookErrors'
import { MAX_WEBHOOK_NAME, webhookChannels, webhookLine, webhookNameError } from '../lib/webhookView'
import { useWebhookFocusStore } from '../store/webhookFocusStore'
import WebhookEditor from './WebhookEditor'

function CreateWebhook({
  channels,
  channelId,
  onCreated
}: {
  channels: Channel[]
  /** O canal já marcado (veio de Editar canal). */
  channelId: string | null
  onCreated: (webhook: Webhook) => void
}): React.JSX.Element {
  const [name, setName] = useState('')
  const [channel, setChannel] = useState(channelId ?? channels[0]?.id ?? '')
  const [busy, setBusy] = useState(false)
  const submit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    setBusy(true)
    const ok = await orWebhookToast(async () => onCreated(await createWebhook(channel, name.trim())))
    if (ok) setName('')
    setBusy(false)
  }
  return (
    <form
      onSubmit={(e) => void submit(e)}
      className="grid gap-3 rounded-xl border border-subtle bg-surface p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto] lg:items-end"
    >
      <Input
        label="Nome"
        placeholder="ex.: Avisos do GitHub"
        autoComplete="off"
        value={name}
        maxLength={MAX_WEBHOOK_NAME}
        onChange={(e) => setName(e.target.value)}
      />
      <label className="flex min-w-0 flex-col gap-1.5 text-ds-sm font-medium text-secondary">
        Canal
        <select value={channel} onChange={(e) => setChannel(e.target.value)} className="glass-input min-w-0">
          {channels.map((c) => (
            <option key={c.id} value={c.id}>
              #{c.name}
            </option>
          ))}
        </select>
      </label>
      <Button type="submit" icon={PlusIcon} loading={busy} disabled={webhookNameError(name) !== null || !channel}>
        Criar webhook
      </Button>
    </form>
  )
}

function WebhookRow({
  webhook,
  open,
  onToggle,
  allChannels,
  onSaved,
  onDeleted
}: {
  webhook: Webhook
  open: boolean
  onToggle: () => void
  allChannels: Channel[]
  onSaved: (webhook: Webhook) => void
  onDeleted: (id: string) => void
}): React.JSX.Element {
  // A hora em que a linha apareceu basta para "há 2 dias".
  const [now] = useState(() => Date.now())
  const Chevron = open ? ChevronUpIcon : ChevronDownIcon
  return (
    <li className="min-w-0 rounded-lg border border-subtle bg-surface">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="focus-ring-inset flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-lg p-3 text-left hover:bg-fg/5"
      >
        <Avatar name={webhook.name} avatarUrl={webhook.avatar_url} size={40} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-ds-md font-semibold text-strong">{webhook.name}</span>
          <span className="block break-words text-ds-xs text-muted">{webhookLine(webhook, allChannels, now)}</span>
        </span>
        <Chevron size={16} className="shrink-0 text-faint" />
      </button>
      {open && (
        <WebhookEditor
          webhook={webhook}
          channels={webhookChannels(allChannels)}
          onSaved={onSaved}
          onDeleted={onDeleted}
        />
      )}
    </li>
  )
}

function WebhookList({
  list,
  channels,
  focus,
  clearFocus,
  onChange
}: {
  list: Webhook[]
  /** Só os deste canal (veio de Editar canal); null = todos. */
  focus: string | null
  clearFocus: () => void
  channels: Channel[]
  onChange: (next: (list: Webhook[]) => Webhook[]) => void
}): React.JSX.Element {
  const [openId, setOpenId] = useState<string | null>(null)
  const shown = focus ? list.filter((w) => w.channel_id === focus) : list
  const focusName = channels.find((c) => c.id === focus)?.name

  return (
    <div className="flex flex-col gap-4">
      <CreateWebhook
        key={focus}
        channels={webhookChannels(channels)}
        channelId={focus}
        onCreated={(w) => {
          onChange((now) => [...now, w])
          setOpenId(w.id)
          // Criado noutro canal: sem o filtro, para ele aparecer.
          if (focus !== w.channel_id) clearFocus()
        }}
      />
      {focusName && (
        <p className="flex flex-wrap items-center gap-2 text-ds-sm text-muted">
          Mostrando só os de #{focusName}.
          <Button variant="ghost" size="sm" className="max-sm:min-h-10" onClick={clearFocus}>
            Ver todos
          </Button>
        </p>
      )}
      {shown.length === 0 ? (
        <p className="rounded-lg border border-subtle px-4 py-6 text-center text-ds-sm text-muted">
          {focusName ? 'Nenhum webhook neste canal ainda.' : 'Nenhum webhook neste servidor ainda.'}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {shown.map((w) => (
            <WebhookRow
              key={w.id}
              webhook={w}
              open={openId === w.id}
              onToggle={() => setOpenId(openId === w.id ? null : w.id)}
              allChannels={channels}
              onSaved={(saved) => onChange((now) => now.map((i) => (i.id === saved.id ? saved : i)))}
              onDeleted={(id) => onChange((now) => now.filter((i) => i.id !== id))}
            />
          ))}
        </ul>
      )}
    </div>
  )
}

/** Configurações do servidor → Webhooks: criar, copiar o endereço, testar e cuidar. */
export default function ServerWebhooksSection(): React.JSX.Element | null {
  const serverId = useServerStore((s) => s.currentServer?.id ?? null)
  const channels = useServerStore((s) => s.channels)
  const webhooks = useLoad(serverId, () => listServerWebhooks(serverId ?? ''))
  // O filtro vale só para esta visita: a próxima mostra todos.
  const [focus, setFocus] = useState(() => useWebhookFocusStore.getState().channelId)
  useEffect(() => useWebhookFocusStore.getState().clear(), [])

  return (
    <div className="flex flex-col gap-4">
      <p className="text-ds-sm text-secondary">
        Um webhook é um endereço que deixa outros sites e programas escreverem num canal: avisos do GitHub, da loja, do
        servidor de jogo. Quem usa o endereço não precisa de conta.
      </p>
      <DevDocsLink page="webhooks">Ver como usar</DevDocsLink>
      <LoadGate state={webhooks} failedText="Não foi possível carregar os webhooks.">
        {(list) => (
          <WebhookList
            list={list}
            channels={channels}
            focus={focus}
            clearFocus={() => setFocus(null)}
            onChange={webhooks.change}
          />
        )}
      </LoadGate>
    </div>
  )
}
