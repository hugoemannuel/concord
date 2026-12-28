import { Ionicons } from '@expo/vector-icons'
import { memo } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { colors, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { PathIcon } from '../../../shared/ui/PathIcon'
import { DIAMOND_PATHS } from '../../../shared/ui/icons/hubIcons'
import { ProposalsBadge } from '../../proposals/components/ProposalsBadge'
import type { Server } from '../api/servers'
import type { RailItem } from '../lib/railDms'
import { useRailDms } from '../hooks/useRailDms'
import { useRailScroller } from '../hooks/useRailScroller'
import { RailDms } from './RailDms'
import { RailHome } from './rail/RailHome'
import { RailServers } from './rail/RailServers'
import { GuestVisitsRail } from '../../guests/components/GuestVisitsRail'
import { ApoioRailButton } from '../../apoio/components/ApoioRailButton'

interface ServerRailProps {
  servers: Server[]
  /** Servidor aberto; null = área de DMs. */
  selectedId: string | null
  onSelect: (serverId: string | null) => void
  /** O diamante logo abaixo das DMs (como na web): Melhorias (Propostas, Novidades e Rank global). */
  onOpenHub?: () => void
  /** Tocar numa conversa logo abaixo do ícone de DMs: a da minha chamada privada e as não lidas. */
  onOpenDm?: (dm: RailItem) => void
  /** O "+" no fim: criar ou entrar em um servidor. */
  onAddServer?: () => void
}

const noop = () => {}

const SIZE = 48
const addColor = colors.textPositive

/** As conversas logo abaixo do ícone de DMs: só elas redesenham quando chega mensagem privada. */
function LiveRailDms({ onOpen }: { onOpen: (dm: RailItem) => void }) {
  return <RailDms dms={useRailDms()} onOpen={onOpen} />
}

/** Trilho da esquerda: ícone de DMs no topo e um botão por servidor. */
export const ServerRail = memo(function ServerRail({ servers, selectedId, onSelect, onOpenHub, onOpenDm = noop, onAddServer }: ServerRailProps) {
  const { scroller, props } = useRailScroller()
  return (
    <ScrollView {...props} style={styles.rail} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <RailHome selected={selectedId === null} onPress={() => onSelect(null)} />
      <LiveRailDms onOpen={onOpenDm} />
      <View style={styles.divider} />
      {onOpenHub ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Melhorias" onPress={onOpenHub} style={({ pressed }) => [styles.item, styles.hub, pressed && styles.pressed]}>
          <PathIcon paths={DIAMOND_PATHS} color={colors.textBrand} size={24} />
          <ProposalsBadge />
        </Pressable>
      ) : null}
      <ApoioRailButton />
      <RailServers servers={servers} selectedId={selectedId} onSelect={onSelect} scroller={scroller} />
      <GuestVisitsRail />
      {onAddServer ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Adicionar um servidor" onPress={onAddServer} style={({ pressed }) => [styles.item, styles.add, pressed && styles.addPressed]}>
          <Ionicons name="add" size={26} color={addColor} />
        </Pressable>
      ) : null}
    </ScrollView>
  )
})

const styles = StyleSheet.create({
  rail: { width: 72, backgroundColor: colors.bgTertiary, flexGrow: 0 },
  content: { alignItems: 'center', paddingVertical: spacing.md, gap: spacing.sm },
  item: { width: SIZE, height: SIZE, minHeight: MIN_TOUCH, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7, transform: [{ scale: 0.92 }] },
  hub: { backgroundColor: colors.bgAccent },
  add: { backgroundColor: colors.bgAccent },
  addPressed: { backgroundColor: colors.greenStrong },
  divider: { width: 32, height: 2, borderRadius: 1, backgroundColor: colors.borderSubtle }
})
