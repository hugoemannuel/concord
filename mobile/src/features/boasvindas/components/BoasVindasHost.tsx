import { useRouter } from 'expo-router'
import { useEffect } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { onRealtimeReconnect } from '../../../shared/api/realtime'
import { onWsEvent } from '../../../shared/api/ws'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { Channel } from '../../servers/api/channels'
import { channelRoute } from '../../topics/lib/topicRoutes'
import { useIntroHolds } from '../../oficial/hooks/useIntroHolds'
import { useServersStore } from '../../servers/store/serversStore'
import type { WelcomeView } from '../api/boasVindas'
import { useWelcomeFlow } from '../hooks/useWelcomeFlow'
import { handleBoasVindasEvent } from '../lib/boasVindasEvents'
import type { WelcomeMode } from '../lib/steps'
import { useBoasVindasStore } from '../store/boasVindasStore'
import { WelcomeStepView } from './WelcomeStepView'

const NONE: Channel[] = []

/** Os canais sugeridos, na ordem do dono; os de voz ficam de fora (no celular, tocar entraria na call). */
function suggested(channels: Channel[], ids: string[]): Channel[] {
  return ids.flatMap((id) => channels.filter((c) => c.id === id && c.type !== 'voice'))
}

function WelcomeSheet({ server, view, mode }: { server: { id: string; name: string }; view: WelcomeView; mode: WelcomeMode }) {
  const router = useRouter()
  const close = useBoasVindasStore((s) => s.close)
  const channels = suggested(useServersStore((s) => s.channelsByServer[server.id] ?? NONE), view.channel_ids)
  // Só os canais que dá para mostrar: sem nenhum, o passo deles não existe.
  const flow = useWelcomeFlow(server.id, { ...view, channel_ids: channels.map((c) => c.id) }, mode, close)
  if (!flow.step) return null
  return (
    <ModalSheet title={mode === 'review' ? 'Regras e respostas' : `Boas-vindas a ${server.name}`} onClose={flow.busy ? undefined : close}>
      {flow.total > 1 ? (
        <Text accessibilityLiveRegion="polite" style={styles.progress}>
          Passo {flow.index + 1} de {flow.total}
        </Text>
      ) : null}
      <WelcomeStepView
        step={flow.step}
        message={view.message}
        rules={view.rules}
        channels={channels}
        answers={flow.answers}
        onAnswer={flow.answer}
        agreed={mode === 'review' ? null : flow.agreed}
        onAgree={flow.setAgreed}
        onChannel={(channel) => {
          close()
          router.push(channelRoute({ id: channel.id, name: channel.name, serverId: server.id, type: channel.type }) as never)
        }}
      />
      <View style={styles.actions}>
        {flow.back ? <Button title="Voltar" variant="secondary" onPress={flow.back} disabled={flow.busy} /> : null}
        <Button title={flow.button.label} onPress={() => void flow.next()} disabled={flow.button.disabled} loading={flow.busy} />
      </View>
    </ModalSheet>
  )
}

/** As boas-vindas do servidor, por cima de qualquer tela, e as mudanças que chegam pelo WebSocket. */
export function BoasVindasHost() {
  const open = useBoasVindasStore((s) => s.open)
  const view = useBoasVindasStore((s) => (open ? s.byServer[open.serverId] : undefined))
  const server = useServersStore((s) => s.servers.find((sv) => sv.id === open?.serverId))
  useEffect(
    () =>
      onWsEvent((event) =>
        handleBoasVindasEvent(event, {
          configChanged: (id) => void useBoasVindasStore.getState().configChanged(id).catch(() => undefined),
          memberChanged: (id) => {
            const store = useBoasVindasStore.getState()
            if (store.byServer[id]) void store.refresh(id).catch(() => undefined)
          }
        })
      ),
    []
  )
  // Sem conexão os avisos se perdem: quando ela volta, relê o servidor aberto.
  useEffect(
    () =>
      onRealtimeReconnect(() => {
        const store = useBoasVindasStore.getState()
        if (store.visited) void store.configChanged(store.visited).catch(() => undefined)
      }),
    []
  )
  const holding = useIntroHolds(server)
  if (!open || !view || !server || holding) return null
  return <WelcomeSheet key={`${server.id}:${open.mode}`} server={server} view={view} mode={open.mode} />
}

const styles = StyleSheet.create({
  progress: { color: colors.textMuted, fontSize: fontSize.xs },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm }
})
