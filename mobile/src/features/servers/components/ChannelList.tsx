import { Ionicons } from '@expo/vector-icons'
import { Fragment } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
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
import { UnreadDot } from '../../chat/components/UnreadBadge'
import type { Channel, ChannelCategory, ChannelLayout } from '../api/channels'
import { channelSections } from '../lib/channelSections'
import { IconButton } from '../../../shared/ui/IconButton'
import { useMutedChannels } from '../../notifications/hooks/useMutedChannels'
import { useNotifySettingsStore } from '../../notifications/store/notifySettingsStore'
import { ServerBackdrop } from '../../serverprofile/components/ServerBackdrop'
import { ServerHeaderArt } from '../../serverprofile/components/ServerHeaderArt'
import { PendingRequestsRow } from '../../joinrequests/components/PendingRequestsRow'
import { ServerMatchesSection } from '../../salinhasEmJogo/components/ServerMatchesSection'
import { SidebarTopics } from '../../topics/components/SidebarTopics'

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
  /** Não lidas por canal (só na sessão): o nome fica em negrito e ganha um ponto. */
  unreadChannels?: Record<string, number>
  /** Quem está em cada canal de voz (id do canal -> pessoas). */
  voiceMembers?: Record<string, VoiceRosterMember[]>
  onOpenChannel: (channel: Channel) => void
  /** Entrar na chamada do canal de voz. */
  onJoinVoice?: (channel: Channel) => void
  onRetry: () => void
  /** Segurar um canal: o menu dele (notificações, editar, deletar). */
  onLongPressChannel?: (channel: Channel) => void
  /** Segurar o título de uma categoria (só quem gerencia canais): o menu dela. */
  onLongPressCategory?: (category: ChannelCategory) => void
}

const NO_UNREAD: Record<string, number> = {}

interface ChannelRowProps {
  channel: Channel
  unread: boolean
  /** Silenciado: esmaece, sem ponto de não lida, com o sino cortado. */
  muted: boolean
  members: VoiceRosterMember[]
  onPress: () => void
  onLongPress?: () => void
  /** Canal de voz: abre o chat dele sem entrar na call (o "Text in Voice" do desktop). */
  onOpenChat?: () => void
}

/** # no de texto, alto-falante no de voz e balões no fórum. */
function ChannelIcon({ type }: { type: Channel['type'] }) {
  if (type === 'text') return <Text style={styles.hash}>#</Text>
  return <Ionicons name={type === 'voice' ? 'volume-high' : 'chatbubbles'} size={20} color={colors.interactiveNormal} />
}

/** Um canal: ícone, nome, ponto de não lida e, nos de voz, quem está lá dentro. */
function ChannelRow({ channel, unread, muted, members, onPress, onLongPress, onOpenChat }: ChannelRowProps) {
  const locked = useRoomLocked(channel.id)
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={channelRowLabel(channel, members.length, muted, locked)}
        onPress={onPress}
        onLongPress={onLongPress}
        style={({ pressed }) => [styles.row, muted && styles.muted, pressed && styles.pressed]}
      >
        <ChannelIcon type={channel.type} />
        <Text style={[styles.name, unread && styles.nameUnread]} numberOfLines={1}>
          {channel.name}
        </Text>
        {channel.age_restricted ? <Text style={styles.adult}>{AGE_BADGE}</Text> : null}
        {channel.type === 'voice' ? <VoiceRoomLock channelId={channel.id} /> : null}
        {channel.type === 'voice' ? <VoiceCapacityBadge people={members.length} limit={channel.user_limit} /> : null}
        {muted ? <Ionicons name="notifications-off-outline" size={14} color={colors.interactiveMuted} /> : unread ? <UnreadDot /> : null}
        {onOpenChat ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Chat de ${channel.name}`} onPress={onOpenChat} hitSlop={8} style={styles.chat}>
            <Ionicons name="chatbubble-outline" size={18} color={colors.interactiveNormal} />
          </Pressable>
        ) : null}
      </Pressable>
      {members.map((member) => (
        <VoiceMemberRow key={member.id} member={member} channelId={channel.id} serverId={channel.server_id} />
      ))}
    </View>
  )
}

/** Título de uma seção; o de categoria abre o menu dela ao segurar (quem gerencia canais). */
function SectionTitle({ title, category, onLongPress }: { title: string; category?: ChannelCategory; onLongPress?: (category: ChannelCategory) => void }) {
  if (!category || !onLongPress) return <Text style={styles.section}>{title}</Text>
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Categoria ${title}`} accessibilityHint="Segure para as opções" onLongPress={() => onLongPress(category)} style={styles.sectionButton}>
      <Text style={styles.section}>{title}</Text>
    </Pressable>
  )
}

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
export function ChannelList({ serverId, serverName, onOpenMenu, channels, layout, error, unreadChannels = NO_UNREAD, voiceMembers = {}, onOpenChannel, onJoinVoice, onRetry, onLongPressChannel, onLongPressCategory }: ChannelListProps) {
  const open = (channel: Channel): void => (channel.type === 'voice' ? onJoinVoice?.(channel) : onOpenChannel(channel))
  const { serverMuted, isChannelMuted } = useMutedChannels(serverId)

  return (
    <View style={styles.container}>
      <ServerBackdrop serverId={serverId} />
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
            <EventsButton serverId={serverId} {...eventRooms(channels, onJoinVoice)} />
            <IconButton
              icon={serverMuted ? 'notifications-off-outline' : 'notifications-outline'}
              label={serverMuted ? 'Notificações do servidor (silenciado)' : 'Notificações do servidor'}
              onPress={() => useNotifySettingsStore.getState().openModal({ serverId, name: serverName })}
            />
          </>
        ) : null}
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {error ? (
          <View style={styles.error}>
            <Banner message="Não foi possível carregar os canais." />
            <Button title="Tentar de novo" onPress={onRetry} variant="secondary" />
          </View>
        ) : null}
        {serverId ? <PendingRequestsRow serverId={serverId} /> : null}
        {serverId ? <ServerMatchesSection serverId={serverId} /> : null}
        {channelSections(channels, layout).map((section) => (
          <View key={section.key}>
            {section.title ? <SectionTitle title={section.title} category={layout?.categories.find((c) => c.id === section.key)} onLongPress={onLongPressCategory} /> : null}
            {section.channels.map((channel) => (
              <Fragment key={channel.id}>
                <ChannelRow
                  channel={channel}
                  unread={(unreadChannels[channel.id] ?? 0) > 0}
                  muted={serverMuted || isChannelMuted(channel.id)}
                  members={voiceMembers[channel.id] ?? []}
                  onPress={() => open(channel)}
                  onLongPress={onLongPressChannel ? () => onLongPressChannel(channel) : undefined}
                  onOpenChat={channel.type === 'voice' ? () => onOpenChannel(channel) : undefined}
                />
                <SidebarTopics channel={channel} unread={unreadChannels} isMuted={(id) => serverMuted || isChannelMuted(channel.id) || isChannelMuted(id)} />
              </Fragment>
            ))}
          </View>
        ))}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  chat: { minWidth: 32, minHeight: 32, alignItems: 'center', justifyContent: 'center' },
  container: { flex: 1, backgroundColor: colors.bgPrimary, borderTopLeftRadius: radius.lg, overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', paddingRight: spacing.xs },
  serverButton: { flex: 1, minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, margin: spacing.xs, paddingHorizontal: spacing.md, borderRadius: radius.md },
  server: { flexShrink: 1, color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700', paddingVertical: spacing.md },
  muted: { opacity: 0.5 },
  content: { paddingHorizontal: spacing.sm, paddingBottom: spacing.xl, gap: spacing.sm },
  sectionButton: { minHeight: 36, justifyContent: 'center' },
  section: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', padding: spacing.sm },
  row: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm, borderRadius: radius.md },
  pressed: { backgroundColor: colors.bgAccent },
  hash: { color: colors.interactiveNormal, fontSize: fontSize.lg, width: 20, textAlign: 'center' },
  name: { color: colors.textSecondary, fontSize: fontSize.md, flexShrink: 1 },
  nameUnread: { color: colors.textStrong, fontWeight: '700' },
  adult: { color: colors.red, fontSize: fontSize.xs, fontWeight: '700' },
  error: { gap: spacing.sm, padding: spacing.sm }
})
