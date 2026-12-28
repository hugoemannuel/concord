import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { API_BASE_URL } from '../../../shared/lib/config'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ConfirmSheet } from '../../../shared/ui/ConfirmSheet'
import { Input } from '../../../shared/ui/Input'
import { useUnsavedMark } from '../../../shared/ui/UnsavedGuard'
import { CopyBox, copyText } from '../../bots/components/CopyBox'
import { BotPhotoField } from '../../bots/components/settings/BotPhotoField'
import { useBusy } from '../../bots/hooks/useBusy'
import type { Channel } from '../../servers/api/channels'
import { deleteWebhook, deleteWebhookAvatar, renewWebhookToken, sendWebhookTest, updateWebhook, uploadWebhookAvatar, type Webhook } from '../api/webhooks'
import { orWebhookToast } from '../lib/webhookErrors'
import { MAX_WEBHOOK_NAME, webhookNameError, webhookUrl, webhookUrlHidden } from '../lib/webhookView'
import { ChannelPicker } from './ChannelPicker'

const ORIGIN = new URL(API_BASE_URL).origin

interface WebhookEditorProps {
  webhook: Webhook
  /** Os canais que aceitam webhook. */
  channels: Channel[]
  onSaved: (webhook: Webhook) => void
  onDeleted: (id: string) => void
}

/** Copiar, testar e trocar o endereço. */
function Address({ webhook, onSaved }: Pick<WebhookEditorProps, 'webhook' | 'onSaved'>) {
  const [asking, setAsking] = useState(false)
  const { busy, run } = useBusy(orWebhookToast)
  const url = webhookUrl(webhook, ORIGIN)
  const test = async (): Promise<void> => {
    if (await run(() => sendWebhookTest(webhook, `Teste do webhook **${webhook.name}**: está funcionando!`))) showToast('Mensagem de teste mandada. Veja no canal.')
  }
  const renew = async (): Promise<void> => {
    if (await run(async () => onSaved(await renewWebhookToken(webhook.id)))) showToast('Endereço novo pronto. Copie e troque onde usava o antigo.')
  }
  return (
    <View style={styles.group}>
      <CopyBox label="Endereço do webhook" value={url} shown={webhookUrlHidden(webhook, ORIGIN)} copyLabel="Copiar endereço" />
      <Text style={styles.hint}>Quem tem este endereço escreve no canal sem entrar na Salinha. Não publique em lugar aberto.</Text>
      <Button title="Copiar endereço para o GitHub" variant="secondary" onPress={() => copyText(`${url}/github`)} />
      <Text style={styles.hint}>Onde outro serviço pedir um webhook do Discord, cole o endereço comum: o formato é o mesmo.</Text>
      <Button title="Testar agora" variant="secondary" loading={busy} onPress={() => void test()} />
      <Button title="Gerar endereço novo" variant="secondary" disabled={busy} onPress={() => setAsking(true)} />
      {asking ? (
        <ConfirmSheet title="Gerar endereço novo" confirmLabel="Gerar novo" onClose={() => setAsking(false)} onConfirm={renew}>
          O endereço de agora para de funcionar na hora. Você vai precisar trocar em cada serviço que o usa.
        </ConfirmSheet>
      ) : null}
    </View>
  )
}

/** Foto (salva na hora), nome e canal (no Salvar). */
function Basics({ webhook, channels, onSaved }: Omit<WebhookEditorProps, 'onDeleted'>) {
  const [name, setName] = useState(webhook.name)
  const [channelId, setChannelId] = useState(webhook.channel_id)
  const photo = useBusy(orWebhookToast)
  const { busy, run } = useBusy(orWebhookToast)
  const error = webhookNameError(name)
  const dirty = name.trim() !== webhook.name || channelId !== webhook.channel_id
  useUnsavedMark(dirty)
  const save = async (): Promise<void> => {
    const ok = await run(async () => {
      const saved = await updateWebhook(webhook.id, { name: name.trim(), channel_id: channelId })
      onSaved(saved)
      setName(saved.name)
    })
    if (ok) showToast('Webhook salvo.')
  }
  return (
    <View style={styles.group}>
      <BotPhotoField
        name={webhook.name}
        uri={webhook.avatar_url}
        busy={photo.busy}
        onPick={(file) => void photo.run(async () => onSaved(await uploadWebhookAvatar(webhook.id, file)))}
        onRemove={() => void photo.run(async () => onSaved(await deleteWebhookAvatar(webhook.id)))}
      />
      <Input label="Nome" value={name} maxLength={MAX_WEBHOOK_NAME} error={error} onChangeText={setName} />
      <ChannelPicker channels={channels} value={channelId} onChange={setChannelId} />
      {dirty ? <Button title="Salvar" loading={busy} disabled={error !== null} onPress={() => void save()} /> : null}
    </View>
  )
}

function DeleteWebhook({ webhook, onDeleted }: Pick<WebhookEditorProps, 'webhook' | 'onDeleted'>) {
  const [asking, setAsking] = useState(false)
  const remove = async (): Promise<void> => {
    if (await orWebhookToast(() => deleteWebhook(webhook.id))) onDeleted(webhook.id)
  }
  return (
    <>
      <Button title="Apagar webhook" variant="danger" onPress={() => setAsking(true)} />
      {asking ? (
        <ConfirmSheet title={`Apagar ${webhook.name}`} confirmLabel="Apagar webhook" onClose={() => setAsking(false)} onConfirm={remove}>
          O endereço para de funcionar e não dá para desfazer. As mensagens que ele mandou continuam no canal.
        </ConfirmSheet>
      ) : null}
    </>
  )
}

/** Tudo de um webhook: endereço, aparência e apagar. */
export function WebhookEditor(props: WebhookEditorProps) {
  return (
    <View style={styles.editor}>
      <Address webhook={props.webhook} onSaved={props.onSaved} />
      <Basics webhook={props.webhook} channels={props.channels} onSaved={props.onSaved} />
      <DeleteWebhook webhook={props.webhook} onDeleted={props.onDeleted} />
    </View>
  )
}

const styles = StyleSheet.create({
  editor: { gap: spacing.xl, padding: spacing.md, borderTopWidth: 1, borderTopColor: colors.borderSubtle },
  group: { gap: spacing.md },
  hint: { color: colors.textMuted, fontSize: fontSize.xs }
})
