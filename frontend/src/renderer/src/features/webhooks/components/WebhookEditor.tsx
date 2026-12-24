import { useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import Button from '../../../shared/ui/Button'
import Input from '../../../shared/ui/Input'
import CopyField from '../../bots/components/CopyField'
import ImageField from '../../bots/components/ImageField'
import { apiOrigin } from '../../bots/lib/devLinks'
import ConfirmModal from '../../friends/components/ConfirmModal'
import type { Channel } from '../../servers/api/channels'
import { deleteWebhook, renewWebhookToken, sendWebhookTest, type Webhook } from '../api/webhooks'
import { orWebhookToast } from '../lib/webhookErrors'
import { saveWebhook, webhookDraft, webhookDirty } from '../lib/webhookDraft'
import { MAX_WEBHOOK_NAME, webhookNameError, webhookUrl, webhookUrlHidden } from '../lib/webhookView'
import WebhookExamples from './WebhookExamples'

export interface WebhookEditorProps {
  webhook: Webhook
  /** Os canais que aceitam webhook. */
  channels: Channel[]
  onSaved: (webhook: Webhook) => void
  onDeleted: (id: string) => void
}

/** Nome, foto e canal, com o salvar. */
function Basics({ webhook, channels, onSaved }: Omit<WebhookEditorProps, 'onDeleted'>): React.JSX.Element {
  const [draft, setDraft] = useState(() => webhookDraft(webhook))
  const [saving, setSaving] = useState(false)
  const error = webhookNameError(draft.name)
  const save = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    setSaving(true)
    await orWebhookToast(async () => {
      const saved = await saveWebhook(webhook, draft)
      onSaved(saved)
      setDraft(webhookDraft(saved))
      showToast.success('Webhook salvo.')
    })
    setSaving(false)
  }
  return (
    <form onSubmit={(e) => void save(e)} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Nome"
          value={draft.name}
          maxLength={MAX_WEBHOOK_NAME}
          error={error}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
        />
        <label className="flex flex-col gap-1.5 text-ds-sm font-medium text-secondary">
          Canal
          <select
            value={draft.channelId}
            onChange={(e) => setDraft({ ...draft, channelId: e.target.value })}
            className="glass-input"
          >
            {channels.map((c) => (
              <option key={c.id} value={c.id}>
                #{c.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <ImageField
        kind="avatar"
        label="Foto"
        saved={webhook.avatar_url}
        value={draft.avatar}
        onChange={(avatar) => setDraft({ ...draft, avatar })}
      />
      {webhookDirty(webhook, draft) && (
        <Button type="submit" className="self-start" loading={saving} disabled={error !== null}>
          Salvar
        </Button>
      )}
    </form>
  )
}

/** Copiar, testar e trocar o endereço. */
function Address({ webhook, onSaved }: Pick<WebhookEditorProps, 'webhook' | 'onSaved'>): React.JSX.Element {
  const [testing, setTesting] = useState(false)
  const [asking, setAsking] = useState(false)
  const origin = apiOrigin()
  const test = async (): Promise<void> => {
    setTesting(true)
    const ok = await orWebhookToast(() =>
      sendWebhookTest(webhook, `Teste do webhook **${webhook.name}**: está funcionando!`)
    )
    if (ok) showToast.success('Mensagem de teste mandada. Veja no canal.')
    setTesting(false)
  }
  const renew = async (): Promise<void> => {
    if (await orWebhookToast(async () => onSaved(await renewWebhookToken(webhook.id)))) {
      showToast.success('Endereço novo pronto. Copie e troque onde usava o antigo.')
    }
  }
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <CopyField
        label="Endereço do webhook"
        value={webhookUrl(webhook, origin)}
        shown={webhookUrlHidden(webhook, origin)}
        copyLabel="Copiar endereço"
      />
      <p className="text-ds-xs text-muted">
        Quem tem este endereço escreve no canal sem entrar na Salinha. Não publique em lugar aberto.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" loading={testing} onClick={() => void test()}>
          Testar agora
        </Button>
        <Button variant="ghost" onClick={() => setAsking(true)}>
          Gerar endereço novo
        </Button>
      </div>
      <ConfirmModal
        open={asking}
        title="Gerar endereço novo"
        confirmLabel="Gerar novo"
        onClose={() => setAsking(false)}
        onConfirm={renew}
      >
        O endereço de agora para de funcionar na hora. Você vai precisar trocar em cada serviço que o usa.
      </ConfirmModal>
      <WebhookExamples webhook={webhook} origin={origin} />
    </div>
  )
}

function DeleteWebhook({ webhook, onDeleted }: Pick<WebhookEditorProps, 'webhook' | 'onDeleted'>): React.JSX.Element {
  const [asking, setAsking] = useState(false)
  return (
    <>
      <Button variant="ghost" className="self-start text-danger!" onClick={() => setAsking(true)}>
        Apagar webhook
      </Button>
      <ConfirmModal
        open={asking}
        title={`Apagar ${webhook.name}`}
        confirmLabel="Apagar webhook"
        onClose={() => setAsking(false)}
        onConfirm={async () => {
          if (await orWebhookToast(() => deleteWebhook(webhook.id))) onDeleted(webhook.id)
        }}
      >
        O endereço para de funcionar e não dá para desfazer. As mensagens que ele mandou continuam no canal.
      </ConfirmModal>
    </>
  )
}

/** Tudo de um webhook: aparência, endereço, exemplos e apagar. */
export default function WebhookEditor(props: WebhookEditorProps): React.JSX.Element {
  return (
    <div className="flex min-w-0 flex-col gap-5 border-t border-subtle p-3 sm:p-4">
      <Address webhook={props.webhook} onSaved={props.onSaved} />
      <div className="h-px bg-fg/10" />
      <Basics webhook={props.webhook} channels={props.channels} onSaved={props.onSaved} />
      <div className="h-px bg-fg/10" />
      <DeleteWebhook webhook={props.webhook} onDeleted={props.onDeleted} />
    </div>
  )
}
