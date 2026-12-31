import { Ionicons } from '@expo/vector-icons'
import { memo } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { colors, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import type { Server } from '../api/servers'
import type { RailItem } from '../lib/railDms'
import { useRailDms } from '../hooks/useRailDms'
import { useRailScroller } from '../hooks/useRailScroller'
import { RailDms } from './RailDms'
import { RailFooter } from './rail/RailFooter'
import { RailHome } from './rail/RailHome'
import { RailServers } from './rail/RailServers'
import { GuestVisitsRail } from '../../guests/components/GuestVisitsRail'

interface ServerRailProps {
  servers: Server[]
  /** Servidor aberto; null = área de DMs. */
  selectedId: string | null
  onSelect: (serverId: string | null) => void
  /** O diamante do rodapé (como na web): Melhorias (Propostas, Novidades e Rank global). */
  onOpenHub?: () => void
  /** Tocar numa conversa logo abaixo do ícone de DMs: a da minha chamada privada e as não lidas. */
  onOpenDm?: (dm: RailItem) => void
  /** O "+" no fim dos servidores: criar ou entrar em um servidor. */
  onAddServer?: () => void
}

const noop = () => {}

const SIZE = 48
const addColor = colors.textPositive

/** As conversas logo abaixo do ícone de DMs: só elas redesenham quando chega mensagem privada. */
function LiveRailDms({ onOpen }: { onOpen: (dm: RailItem) => void }) {
  return <RailDms dms={useRailDms()} onOpen={onOpen} />
}

/** Trilho da esquerda: DMs, servidores e "+" rolam; as funções do app ficam no rodapé fixo. */
export const ServerRail = memo(function ServerRail({ servers, selectedId, onSelect, onOpenHub, onOpenDm = noop, onAddServer }: ServerRailProps) {
  const { scroller, props } = useRailScroller()
  return (
    <View style={styles.rail}>
      <ScrollView {...props} testID="trilho-rolagem" style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <RailHome selected={selectedId === null} onPress={() => onSelect(null)} />
        <LiveRailDms onOpen={onOpenDm} />
        <View style={styles.divider} />
        <RailServers servers={servers} selectedId={selectedId} onSelect={onSelect} scroller={scroller} />
        <GuestVisitsRail />
        {onAddServer ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Adicionar um servidor" onPress={onAddServer} style={({ pressed }) => [styles.item, styles.add, pressed && styles.addPressed]}>
            <Ionicons name="add" size={26} color={addColor} />
          </Pressable>
        ) : null}
      </ScrollView>
      <RailFooter onOpenHub={onOpenHub} />
    </View>
  )
})

const styles = StyleSheet.create({
  rail: { width: 72, backgroundColor: colors.bgTertiary },
  scroll: { flex: 1 },
  content: { alignItems: 'center', paddingVertical: spacing.md, gap: spacing.sm },
  item: { width: SIZE, height: SIZE, minHeight: MIN_TOUCH, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  add: { backgroundColor: colors.bgAccent },
  addPressed: { backgroundColor: colors.greenStrong },
  divider: { width: 32, height: 2, borderRadius: 1, backgroundColor: colors.borderSubtle }
})
