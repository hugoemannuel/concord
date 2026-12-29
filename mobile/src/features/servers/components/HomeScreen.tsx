import { useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { useStableCallback } from '../../../shared/hooks/useStableCallback'
import { colors, spacing } from '../../../shared/theme/tokens'
import { Banner } from '../../../shared/ui/Banner'
import { Button } from '../../../shared/ui/Button'
import { CallBar } from '../../call/components/CallBar'
import { CallNotice } from '../../call/components/CallNotice'
import { KnockBanner } from '../../call/components/KnockBanner'
import { useVoiceChannelsLive } from '../../call/hooks/useVoiceChannelsLive'
import { DirectMessages, type OpenConversationArgs } from '../../chat/components/DirectMessages'
import { UserPanel } from '../../profile/components/UserPanel'
import type { Channel } from '../api/channels'
import type { RailItem } from '../lib/railDms'
import { isSuspended } from '../lib/suspension'
import { useSelectedServerStore } from '../store/selectedServerStore'
import { useServersStore } from '../store/serversStore'
import { ServerRail } from './ServerRail'
import { CreateServerSheet } from './CreateServerSheet'
import { ServerMenuSheet } from './menu/ServerMenuSheet'
import { ChannelEditorHost } from './editor/ChannelEditorHost'
import { ServerChannels } from './home/ServerChannels'
import { SuspendedServerView } from './home/SuspendedServerView'

interface HomeScreenProps {
  onOpenChannel: (channel: Channel) => void
  onOpenConversation: (conversation: OpenConversationArgs) => void
  onOpenFriends: () => void
  /** Toque num canal de voz: entra na chamada. */
  onJoinVoice: (channel: Channel) => void
  /** Barra de chamada: abre a tela cheia. */
  onOpenCall: () => void
  onLeaveCall: () => void
  onOpenSettings: () => void
  /** O diamante do trilho abre a aba Melhorias. */
  onOpenHub?: () => void
  /** Tocar na foto do painel de baixo abre o perfil de quem está logado. */
  onOpenProfile?: (userId: string) => void
}

/** Os servidores ainda não chegaram, ou não deu para carregar. */
function ServersPending({ failed, onRetry }: { failed: boolean; onRetry: () => void }) {
  if (!failed) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator accessibilityLabel="Carregando" color={colors.textMuted} />
      </View>
    )
  }
  return (
    <View style={styles.centered}>
      <Banner message="Não foi possível carregar os servidores." />
      <Button title="Tentar de novo" onPress={onRetry} variant="secondary" />
    </View>
  )
}

/** A lista de servidores e qual está aberto (null = as DMs). */
function useHomeServers() {
  const servers = useServersStore((s) => s.servers)
  const status = useServersStore((s) => s.status)
  const load = useServersStore((s) => s.load)
  const serverId = useSelectedServerStore((s) => s.serverId)
  const chosen = useSelectedServerStore((s) => s.chosen)
  const ensureSelection = useSelectedServerStore((s) => s.ensureSelection)

  useEffect(() => {
    void load()
  }, [load])

  // Só com a lista carregada: antes disso ela está vazia, e a escolha guardada pareceria um servidor que sumiu.
  const loaded = status === 'ready'
  useEffect(() => {
    if (loaded) ensureSelection(servers.map((server) => server.id))
  }, [loaded, servers, ensureSelection])

  // Quem está nas DMs não espera os servidores.
  const inDms = chosen && serverId === null
  const pending = servers.length === 0 && !loaded && !inDms
  return { servers, serverId, server: servers.find((s) => s.id === serverId), pending, failed: status === 'error', load }
}

/** Tela principal: trilho de servidores, lista de canais (ou DMs) e o painel do usuário. */
export function HomeScreen({ onOpenChannel, onOpenConversation, onOpenFriends, onJoinVoice, onOpenCall, onLeaveCall, onOpenSettings, onOpenProfile, onOpenHub }: HomeScreenProps) {
  const { servers, serverId, server, pending, failed, load } = useHomeServers()
  const select = useSelectedServerStore((s) => s.select)
  const [dialog, setDialog] = useState<'menu' | 'create' | null>(null)
  const closeDialog = (): void => setDialog(null)
  const suspended = isSuspended(server)
  // O suspenso não responde; reativado, volta para a lista e é lido.
  useVoiceChannelsLive(useMemo(() => servers.filter((s) => !isSuspended(s)).map((s) => s.id), [servers]))

  const openDm = useStableCallback((dm: RailItem): void => (dm.inCall ? onOpenCall() : onOpenConversation({ id: dm.id, title: dm.title, type: dm.type })))
  const openHub = useStableCallback(() => onOpenHub?.())
  const addServer = useStableCallback(() => setDialog('create'))

  function main() {
    if (pending) return <ServersPending failed={failed} onRetry={() => void load()} />
    if (server && suspended) return <SuspendedServerView key={server.id} server={server} />
    if (server) return <ServerChannels key={server.id} server={server} onOpenMenu={() => setDialog('menu')} onOpenChannel={onOpenChannel} onJoinVoice={onJoinVoice} />
    return <DirectMessages onOpenConversation={onOpenConversation} onOpenFriends={onOpenFriends} />
  }

  return (
    <View style={styles.screen}>
      <View style={styles.columns}>
        <ServerRail servers={servers} selectedId={serverId} onSelect={select} onOpenHub={onOpenHub && openHub} onOpenDm={openDm} onAddServer={addServer} />
        <View style={styles.main}>{main()}</View>
      </View>
      <CallNotice />
      <KnockBanner />
      <CallBar onOpen={onOpenCall} onLeave={onLeaveCall} />
      <UserPanel onOpenSettings={onOpenSettings} onOpenProfile={onOpenProfile} />
      {dialog === 'menu' && server && !suspended ? <ServerMenuSheet server={server} onClose={closeDialog} /> : null}
      {dialog === 'create' ? <CreateServerSheet onClose={closeDialog} onDone={select} /> : null}
      <ChannelEditorHost />
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgTertiary },
  columns: { flex: 1, flexDirection: 'row' },
  main: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xl, backgroundColor: colors.bgPrimary }
})
