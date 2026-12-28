import { Ionicons } from '@expo/vector-icons'
import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import { DevDocsLink } from '../../bots/components/DevDocsLink'
import { LoadGate } from '../../bots/components/LoadGate'
import { Panel } from '../../bots/components/Panel'
import { useBusy } from '../../bots/hooks/useBusy'
import { useLoad } from '../../bots/hooks/useLoad'
import type { Channel } from '../../servers/api/channels'
import { useServersStore } from '../../servers/store/serversStore'
import { createWebhook, listServerWebhooks, type Webhook } from '../api/webhooks'
import { orWebhookToast } from '../lib/webhookErrors'
import { MAX_WEBHOOK_NAME, webhookChannels, webhookLine, webhookNameError } from '../lib/webhookView'
import { useWebhookFocusStore } from '../store/webhookFocusStore'
import { ChannelPicker } from './ChannelPicker'
import { WebhookEditor } from './WebhookEditor'

const NO_CHANNELS: Channel[] = []

/** `start`: o canal já marcado (veio de Editar canal). */
function CreateWebhook({ channels, start, onCreated }: { channels: Channel[]; start: string | null; onCreated: (webhook: Webhook) => void }) {
  const [name, setName] = useState('')
  const [picked, setPicked] = useState(start)
  const { busy, run } = useBusy(orWebhookToast)
  const channelId = picked ?? channels[0]?.id ?? ''
  const create = async (): Promise<void> => {
    if (await run(async () => onCreated(await createWebhook(channelId, name.trim())))) setName('')
  }
  return (
    <Panel title="Criar webhook">
      <Input label="Nome" placeholder="ex.: Avisos do GitHub" value={name} maxLength={MAX_WEBHOOK_NAME} onChangeText={setName} />
      <ChannelPicker channels={channels} value={channelId} onChange={setPicked} />
      <Button title="Criar webhook" loading={busy} disabled={webhookNameError(name) !== null || !channelId} onPress={() => void create()} />
    </Panel>
  )
}

interface WebhookRowProps {
  webhook: Webhook
  open: boolean
  onToggle: () => void
  channels: Channel[]
  onSaved: (webhook: Webhook) => void
  onDeleted: (id: string) => void
}

function WebhookRow({ webhook, open, onToggle, channels, onSaved, onDeleted }: WebhookRowProps) {
  // A hora em que a linha apareceu basta para "há 2 dias".
  const [now] = useState(() => Date.now())
  return (
    <View style={styles.card}>
      <Pressable accessibilityRole="button" accessibilityLabel={webhook.name} accessibilityState={{ expanded: open }} onPress={onToggle} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        <Avatar name={webhook.name} uri={webhook.avatar_url} size={40} />
        <View style={styles.texts}>
          <Text numberOfLines={1} style={styles.name}>
            {webhook.name}
          </Text>
          <Text style={styles.line}>{webhookLine(webhook, channels, now)}</Text>
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.interactiveNormal} />
      </Pressable>
      {open ? <WebhookEditor webhook={webhook} channels={webhookChannels(channels)} onSaved={onSaved} onDeleted={onDeleted} /> : null}
    </View>
  )
}

interface WebhookListProps {
  list: Webhook[]
  /** Só os deste canal (veio de Editar canal); null = todos. */
  focus: string | null
  clearFocus: () => void
  channels: Channel[]
  onChange: (next: (list: Webhook[]) => Webhook[]) => void
}

function WebhookList({ list, focus, clearFocus, channels, onChange }: WebhookListProps) {
  const [openId, setOpenId] = useState<string | null>(null)
  const shown = focus ? list.filter((w) => w.channel_id === focus) : list
  const focusName = channels.find((c) => c.id === focus)?.name
  return (
    <>
      <CreateWebhook
        key={focus}
        channels={webhookChannels(channels)}
        start={focus}
        onCreated={(w) => {
          onChange((now) => [...now, w])
          setOpenId(w.id)
          // Criado noutro canal: sem o filtro, para ele aparecer.
          if (focus !== w.channel_id) clearFocus()
        }}
      />
      {focusName ? (
        <View style={styles.filter}>
          <Text style={styles.line}>Mostrando só os de #{focusName}.</Text>
          <Button title="Ver todos" variant="secondary" onPress={clearFocus} />
        </View>
      ) : null}
      {shown.length === 0 ? <Text style={styles.line}>{focusName ? 'Nenhum webhook neste canal ainda.' : 'Nenhum webhook neste servidor ainda.'}</Text> : null}
      {shown.map((w) => (
        <WebhookRow
          key={w.id}
          webhook={w}
          open={openId === w.id}
          onToggle={() => setOpenId(openId === w.id ? null : w.id)}
          channels={channels}
          onSaved={(saved) => onChange((now) => now.map((i) => (i.id === saved.id ? saved : i)))}
          onDeleted={(id) => onChange((now) => now.filter((i) => i.id !== id))}
        />
      ))}
    </>
  )
}

/** Configurações do servidor → Webhooks: criar, copiar o endereço, testar e cuidar. */
export function ServerWebhooksSection({ serverId }: { serverId: string }) {
  const channels = useServersStore((s) => s.channelsByServer[serverId])
  const webhooks = useLoad(serverId, () => listServerWebhooks(serverId))
  // O filtro vale só para esta visita: a próxima mostra todos.
  const [focus, setFocus] = useState(() => useWebhookFocusStore.getState().channelId)
  useEffect(() => useWebhookFocusStore.getState().clear(), [])
  useEffect(() => {
    if (!channels) void useServersStore.getState().loadChannels(serverId)
  }, [channels, serverId])
  return (
    <View style={styles.section}>
      <Text style={styles.intro}>Um webhook é um endereço que deixa outros sites e programas escreverem num canal: avisos do GitHub, da loja, do servidor de jogo. Quem usa o endereço não precisa de conta.</Text>
      <DevDocsLink page="webhooks" title="Ver como usar" />
      <LoadGate state={webhooks} failedText="Não foi possível carregar os webhooks.">
        {(list) => <WebhookList list={list} focus={focus} clearFocus={() => setFocus(null)} channels={channels ?? NO_CHANNELS} onChange={webhooks.change} />}
      </LoadGate>
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.lg },
  filter: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  intro: { color: colors.textSecondary, fontSize: fontSize.sm },
  card: { borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface, overflow: 'hidden' },
  row: { minHeight: MIN_TOUCH + 12, flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  pressed: { backgroundColor: colors.bgAccent },
  texts: { flex: 1, minWidth: 0, gap: 2 },
  name: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  line: { color: colors.textMuted, fontSize: fontSize.xs }
})
