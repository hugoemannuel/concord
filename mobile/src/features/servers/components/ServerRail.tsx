import { Ionicons } from '@expo/vector-icons'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { colors, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { PathIcon } from '../../../shared/ui/PathIcon'
import { DIAMOND_PATHS } from '../../../shared/ui/icons/hubIcons'
import { UnreadBadge } from '../../chat/components/UnreadBadge'
import type { Server } from '../api/servers'
import type { RailItem } from '../lib/railDms'
import { RailDms } from './RailDms'
import { RailServers } from './rail/RailServers'
import { SantaHat } from '../../seasonal/components/SantaHat'
import { ApoioRailButton } from '../../apoio/components/ApoioRailButton'

interface ServerRailProps {
  servers: Server[]
  /** Servidor aberto; null = área de DMs. */
  selectedId: string | null
  onSelect: (serverId: string | null) => void
  /** Total de DMs não lidas (selo no ícone de DMs). */
  dmUnread?: number
  /** Não lidas por servidor (só na sessão): o ícone ganha um ponto. */
  unreadServers?: Record<string, number>
  /** O diamante logo abaixo das DMs (como na web): Melhorias (Novidades e Rank global; Propostas em breve). */
  onOpenHub?: () => void
  /** Logo abaixo do ícone de DMs: a conversa da minha chamada privada e as DMs não lidas. */
  dms?: RailItem[]
  onOpenDm?: (dm: RailItem) => void
  /** O "+" no fim: criar ou entrar em um servidor. */
  onAddServer?: () => void
}

const NO_DMS: RailItem[] = []
const noop = () => {}

const SIZE = 48
const addColor = colors.textPositive

/** Trilho da esquerda: ícone de DMs no topo e um botão por servidor. */
export function ServerRail({ servers, selectedId, onSelect, dmUnread = 0, unreadServers = {}, onOpenHub, dms = NO_DMS, onOpenDm = noop, onAddServer }: ServerRailProps) {
  return (
    <ScrollView style={styles.rail} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Mensagens diretas"
        accessibilityState={{ selected: selectedId === null }}
        onPress={() => onSelect(null)}
        style={[styles.item, styles.home, selectedId === null && styles.selected]}
      >
        <Ionicons name="chatbubble" size={24} color={colors.white} />
        <SantaHat width={28} style={styles.hat} />
        {dmUnread > 0 ? (
          <View style={styles.badge}>
            <UnreadBadge count={dmUnread} />
          </View>
        ) : null}
      </Pressable>
      <RailDms dms={dms} onOpen={onOpenDm} />
      <View style={styles.divider} />
      {onOpenHub ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Melhorias" onPress={onOpenHub} style={[styles.item, styles.hub]}>
          <PathIcon paths={DIAMOND_PATHS} color={colors.textBrand} size={24} />
        </Pressable>
      ) : null}
      <ApoioRailButton />
      <RailServers servers={servers} selectedId={selectedId} onSelect={onSelect} unreadServers={unreadServers} />
      {onAddServer ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Adicionar um servidor" onPress={onAddServer} style={({ pressed }) => [styles.item, styles.add, pressed && styles.addPressed]}>
          <Ionicons name="add" size={26} color={addColor} />
        </Pressable>
      ) : null}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  rail: { width: 72, backgroundColor: colors.bgTertiary, flexGrow: 0 },
  content: { alignItems: 'center', paddingVertical: spacing.md, gap: spacing.sm },
  item: { width: SIZE, height: SIZE, minHeight: MIN_TOUCH, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  home: { backgroundColor: colors.bgAccent },
  selected: { backgroundColor: colors.brand },
  hat: { position: 'absolute', left: -4, top: -10, transform: [{ rotate: '-12deg' }] },
  hub: { backgroundColor: colors.bgAccent },
  add: { backgroundColor: colors.bgAccent },
  addPressed: { backgroundColor: colors.greenStrong },
  badge: { position: 'absolute', right: -6, bottom: -6 },
  divider: { width: 32, height: 2, borderRadius: 1, backgroundColor: colors.borderSubtle }
})
