import { Ionicons } from '@expo/vector-icons'
import { memo } from 'react'
import { ActivityIndicator, Pressable, SectionList, StyleSheet, Text, View } from 'react-native'
import { usePullToRefresh } from '../../../shared/hooks/usePullToRefresh'
import { useStableCallback } from '../../../shared/hooks/useStableCallback'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { EventsButton } from '../../events/components/EventsButton'
import { Banner } from '../../../shared/ui/Banner'
import { Button } from '../../../shared/ui/Button'
import { useRoomLocked, VoiceRoomLock } from '../../call/components/VoiceRoomLock'
import type { VoiceRosterMember } from '../../call/lib/voiceRoster'
import { AGE_BADGE } from '../../agegate/lib/ageGate'
import { VoiceMemberRow } from './VoiceMemberRow'
import { VoiceCapacityBadge } from './VoiceCapacityBadge'
import { channelRowLabel } from '../lib/channelRowLabel'
import { UnreadBadge } from '../../chat/components/UnreadBadge'
import { useRoomBadge } from '../../chat/hooks/useRoomBadge'
import type { Channel, ChannelCategory, ChannelLayout } from '../api/channels'
import { useChannelRows } from '../hooks/useChannelRows'
import { CategoryHeader } from './list/CategoryHeader'
import { UnsyncedDot } from './list/UnsyncedDot'
import { IconButton } from '../../../shared/ui/IconButton'
import { SwipeAction } from '../../../shared/ui/SwipeAction'
import { markChannelRead } from '../../notifications/lib/markRead'
import { useMutedChannels } from '../../notifications/hooks/useMutedChannels'
import { useNotifySettingsStore } from '../../notifications/store/notifySettingsStore'
import { ServerLevelChip } from '../../serverlevel/components/ServerLevelChip'
import { ServerBackdrop } from '../../serverprofile/components/ServerBackdrop'
import { useServerInk } from '../../serverprofile/hooks/useServerLook'
import { ServerHeaderArt } from '../../serverprofile/components/ServerHeaderArt'
import { PendingRequestsRow } from '../../joinrequests/components/PendingRequestsRow'
import { ServerMatchesSection } from '../../salinhasEmJogo/components/ServerMatchesSection'
import { ChannelTopics } from './channels/ChannelTopics'

interface ChannelListProps {
  /** O servidor (sem ele, não há sino de notificações). */
  serverId?: string
  serverName: string
  /** Tocar no nome abre o menu do servidor (convidar, notificações, sair). */
  onOpenMenu?: () => void
  channels: Channel[]
  /** A organização da barra (sem ela, os canais aparecem por tipo). */
  layout?: ChannelLayout | null
  /** A lista de canais deste servidor falhou ao carregar. */
  error: boolean
  /** Quem está em cada canal de voz (id do canal -> pessoas). */
  voiceMembers?: Record<string, VoiceRosterMember[]>
  onOpenChannel: (channel: Channel) => void
  /** Entrar na chamada do canal de voz. */
  onJoinVoice?: (channel: Channel) => void
  /** Lê a lista de novo ("Tentar de novo" e puxar para atualizar). */
  onRetry: () => unknown
  /** Os canais deste servidor ainda não chegaram. */
  loading?: boolean
  /** Segurar um canal: o menu dele (notificações, editar, deletar). */
  onLongPressChannel?: (channel: Channel) => void
  /** Segurar o título de uma categoria (só quem gerencia canais): o menu dela. */
  onLongPressCategory?: (category: ChannelCategory) => void
}

const NOBODY: VoiceRosterMember[] = []

interface ChannelRowProps {
  channel: Channel
  /** Silenciado: esmaece, sem selo de não lida, com o sino cortado. */
  muted: boolean
  members: VoiceRosterMember[]
  onPress: (channel: Channel) => void
  onLongPress?: (channel: Channel) => void
  /** Canal de voz: abre o chat dele sem entrar na call (o "Text in Voice" do desktop). */
  onOpenChat: (channel: Channel) => void
}

/** # no de texto, alto-falante no de voz e balões no fórum. */
function ChannelIcon({ type, busy }: { type: Channel['type']; busy: boolean }) {
  if (type === 'text') return <Text style={styles.hash}>#</Text>
  // Verde: tem gente no canal de voz (como no desktop).
  return <Ionicons name={type === 'voice' ? 'volume-high' : 'chatbubbles'} size={20} color={busy ? colors.textPositive : colors.interactiveNormal} />
}

/** Um canal: ícone, nome, selo de não lidas ou menções e, nos de voz, quem está lá dentro. Com o selo, arrastar para a esquerda marca como lido. */
const ChannelRow = memo(function ChannelRow({ channel, muted, members, onPress, onLongPress, onOpenChat }: ChannelRowProps) {
  const badge = useRoomBadge(channel.id, muted)
  const ink = useServerInk(channel.server_id)
  const label = channelRowLabel(channel, members.length, muted, useRoomLocked(channel.id))
  return (
    <View>
      <UnsyncedDot channel={channel} />
      <SwipeAction direction="left" icon="checkmark-done" enabled={Boolean(badge)} onTrigger={() => markChannelRead(channel.id, channel.server_id)} testID={`lido-${channel.id}`}>
        {/* O botão do chat fica ao lado, não dentro: errar por pouco não pode entrar na chamada. */}
        <View style={[styles.line, muted && !badge && styles.muted]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={badge ? `${label}, ${badge.label}` : label}
            onPress={() => onPress(channel)}
            onLongPress={onLongPress && (() => onLongPress(channel))}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <ChannelIcon type={channel.type} busy={members.length > 0} />
            <Text style={[styles.name, ink, badge && styles.nameUnread]} numberOfLines={1}>
              {channel.name}
            </Text>
            {channel.age_restricted ? <Text style={styles.adult}>{AGE_BADGE}</Text> : null}
            {channel.type === 'voice' ? <VoiceRoomLock channelId={channel.id} /> : null}
            {channel.type === 'voice' ? <VoiceCapacityBadge people={members.length} limit={channel.user_limit} /> : null}
            {muted ? <Ionicons name="notifications-off-outline" size={14} color={colors.interactiveMuted} /> : null}
            <View style={styles.badge}>{badge ? <UnreadBadge {...badge} /> : null}</View>
          </Pressable>
          {channel.type === 'voice' ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`Chat de ${channel.name}`} onPress={() => onOpenChat(channel)} style={({ pressed }) => [styles.chat, pressed && styles.pressed]}>
              <Ionicons name="chatbubble-outline" size={18} color={colors.interactiveNormal} />
            </Pressable>
          ) : null}
        </View>
      </SwipeAction>
      {members.map((member) => (
        <VoiceMemberRow key={member.id} member={member} channelId={channel.id} serverId={channel.server_id} />
      ))}
      <ChannelTopics channel={channel} muted={muted} />
    </View>
  )
})

/** A sala aberta de um evento é um canal de voz da lista: o nome dele e o "Entrar na sala". */
function eventRooms(channels: Channel[], onJoinVoice?: (channel: Channel) => void) {
  const find = (id: string): Channel | undefined => channels.find((c) => c.id === id)
  return {
    roomNameOf: (id: string): string | null => find(id)?.name ?? null,
    onJoinRoom: onJoinVoice
      ? (id: string): void => {
          const channel = find(id)
          if (channel) onJoinVoice(channel)
        }
      : undefined
  }
}

/** Coluna do meio: nome do servidor, os canais soltos e as categorias. */
export function ChannelList({ serverId, serverName, onOpenMenu, channels, layout, error, loading = false, voiceMembers, onOpenChannel, onJoinVoice, onRetry, onLongPressChannel, onLongPressCategory }: ChannelListProps) {
  const open = useStableCallback((channel: Channel): void => (channel.type === 'voice' ? onJoinVoice?.(channel) : onOpenChannel(channel)))
  const openChat = useStableCallback(onOpenChannel)
  const openMenu = useStableCallback((channel: Channel) => onLongPressChannel?.(channel))
  const { sections, toggle } = useChannelRows(serverId, channels, layout)
  const refreshControl = usePullToRefresh(async () => onRetry())
  const { serverMuted, isChannelMuted } = useMutedChannels(serverId)

  return (
    <View style={styles.container}>
      <ServerBackdrop serverId={serverId} panel="side" rounded />
      <View style={styles.header}>
        {serverId ? <ServerHeaderArt serverId={serverId} fade={colors.bgPrimary} /> : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${serverName}, menu do servidor`}
          disabled={!onOpenMenu}
          onPress={onOpenMenu}
          style={({ pressed }) => [styles.serverButton, pressed && styles.pressed]}
        >
          <Text style={styles.server} numberOfLines={1}>
            {serverName}
          </Text>
          {onOpenMenu ? <Ionicons name="chevron-down" size={18} color={colors.textMuted} /> : null}
        </Pressable>
        {serverId ? (
          <>
            <ServerLevelChip serverId={serverId} />
            <EventsButton serverId={serverId} {...eventRooms(channels, onJoinVoice)} />
            <IconButton
              icon={serverMuted ? 'notifications-off-outline' : 'notifications-outline'}
              label={serverMuted ? 'Notificações do servidor (silenciado)' : 'Notificações do servidor'}
              onPress={() => useNotifySettingsStore.getState().openModal({ serverId, name: serverName })}
            />
          </>
        ) : null}
      </View>
      <SectionList
        testID="lista-de-canais"
        sections={sections}
        keyExtractor={(channel) => channel.id}
        contentContainerStyle={styles.content}
        refreshControl={refreshControl}
        initialNumToRender={20}
        stickySectionHeadersEnabled={false}
        ListHeaderComponent={
          <>
            {error ? (
              <View style={styles.error}>
                <Banner message="Não foi possível carregar os canais." />
                <Button title="Tentar de novo" onPress={() => void onRetry()} variant="secondary" />
              </View>
            ) : null}
            {serverId ? <PendingRequestsRow serverId={serverId} /> : null}
            {serverId ? <ServerMatchesSection serverId={serverId} /> : null}
            {loading ? <ActivityIndicator accessibilityLabel="Carregando" color={colors.textMuted} style={styles.loading} /> : null}
          </>
        }
        renderSectionHeader={({ section: { category, title, collapsed } }) => {
          if (category) return <CategoryHeader serverId={serverId ?? ''} category={category} collapsed={collapsed} onToggle={toggle} onManage={onLongPressCategory} />
          return title ? <Text style={styles.section}>{title}</Text> : null
        }}
        renderItem={({ item }) => (
          <ChannelRow
            channel={item}
            muted={serverMuted || isChannelMuted(item.id)}
            members={voiceMembers?.[item.id] ?? NOBODY}
            onPress={open}
            onLongPress={onLongPressChannel && openMenu}
            onOpenChat={openChat}
          />
        )}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  chat: { width: MIN_TOUCH + 4, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  container: { flex: 1, backgroundColor: colors.bgPrimary, borderTopLeftRadius: radius.lg, overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', paddingRight: spacing.xs },
  serverButton: { flex: 1, minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, margin: spacing.xs, paddingHorizontal: spacing.md, borderRadius: radius.md },
  server: { flexShrink: 1, color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700', paddingVertical: spacing.md },
  muted: { opacity: 0.5 },
  content: { paddingHorizontal: spacing.sm, paddingBottom: spacing.xl },
  loading: { paddingVertical: spacing.xl },
  section: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', padding: spacing.sm, paddingTop: spacing.lg },
  line: { flexDirection: 'row', alignItems: 'center' },
  badge: { marginLeft: 'auto' },
  row: { flex: 1, minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm, borderRadius: radius.md },
  pressed: { backgroundColor: colors.bgAccent },
  hash: { color: colors.interactiveNormal, fontSize: fontSize.lg, width: 20, textAlign: 'center' },
  name: { color: colors.textSecondary, fontSize: fontSize.md, flexShrink: 1 },
  nameUnread: { color: colors.textStrong, fontWeight: '700' },
  adult: { color: colors.red, fontSize: fontSize.xs, fontWeight: '700' },
  error: { gap: spacing.sm, padding: spacing.sm }
})
