// Cópia adaptada do desktop (frontend/src/renderer/src/features/plugins/components/PluginMenu.tsx e hooks/useHeaderPlugins.ts).
import { useRouter } from 'expo-router'
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, spacing } from '../../../../shared/theme/tokens'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import type { ServerPlugin } from '../../api/plugins'
import { useAsk } from '../../hooks/useAsk'
import { usePluginBusy } from '../../hooks/usePluginBusy'
import type { PluginPlace } from '../../lib/channelFeed'
import { mayOpen, needsConsent } from '../../lib/permissions'
import { menuToggle, toggleAction } from '../../lib/pluginSettingsActions'
import { useOpenPluginStore } from '../../store/openPluginStore'
import { usePluginsStore } from '../../store/pluginsStore'
import { ConsentSheet } from '../ConsentSheet'
import { PluginIcon } from '../PluginHeading'
import { UnverifiedBadge } from '../PluginBadges'

const NONE: ServerPlugin[] = []

interface PluginRowProps {
  plugin: ServerPlugin
  busy: boolean
  onOpen: () => void
  onToggle: (on: boolean) => void
}

/** Um plugin instalado: ligado, tocar nele abre; o interruptor vale só para quem toca. */
function PluginRow({ plugin, busy, onOpen, onToggle }: PluginRowProps) {
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Abrir ${plugin.name}`}
        accessibilityState={{ disabled: !plugin.enabled }}
        disabled={!plugin.enabled}
        onPress={onOpen}
        style={({ pressed }) => [styles.open, pressed && styles.pressed]}
      >
        <PluginIcon icon={plugin.icon} />
        <View style={styles.texts}>
          <Text style={styles.name}>{plugin.name}</Text>
          <Text numberOfLines={2} style={styles.description}>
            {plugin.description}
          </Text>
          <UnverifiedBadge plugin={plugin} />
        </View>
      </Pressable>
      <Switch
        accessibilityLabel={plugin.name}
        accessibilityState={{ disabled: busy }}
        disabled={busy}
        value={plugin.enabled}
        onValueChange={onToggle}
        trackColor={{ true: colors.brand, false: colors.interactiveMuted }}
        thumbColor={colors.white}
      />
    </View>
  )
}

/** Os plugins do servidor, para ligar, desligar e abrir neste canal. */
export function PluginsSheet({ place, onClose }: { place: PluginPlace; onClose: () => void }) {
  const { serverId } = place
  const router = useRouter()
  const plugins = usePluginsStore((s) => s.byServer[serverId]) ?? NONE
  const { ids, exclusive } = usePluginBusy()
  const { question, ask, answer } = useAsk<ServerPlugin>()

  /** Liga perguntando antes; false = a pessoa não quis. */
  const enable = async (p: ServerPlugin): Promise<boolean> => {
    if (!(await ask(p))) return false
    await toggleAction(serverId, p.id, true, p.permissions)
    return true
  }
  const open = async (p: ServerPlugin): Promise<void> => {
    if (!(await mayOpen(p, enable))) return
    useOpenPluginStore.getState().show({ place, pluginId: p.id })
    onClose()
    router.push('/plugins/aberto')
  }
  const toggle = (p: ServerPlugin, on: boolean): void => {
    if (on && needsConsent(p)) void enable(p)
    else void menuToggle(exclusive, serverId, p.id, on)
  }

  if (question) return <ConsentSheet plugin={question} onAnswer={answer} />
  return (
    <ModalSheet title="Plugins" onClose={onClose}>
      {plugins.length === 0 ? <Text style={styles.description}>Nenhum plugin instalado neste servidor ainda.</Text> : null}
      {plugins.map((p) => (
        <PluginRow key={p.id} plugin={p} busy={ids.has(p.id)} onOpen={() => void open(p)} onToggle={(on) => toggle(p, on)} />
      ))}
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  open: { flex: 1, minWidth: 0, minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  pressed: { opacity: 0.75 },
  texts: { flex: 1, minWidth: 0, gap: 2 },
  name: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  description: { color: colors.textMuted, fontSize: fontSize.sm }
})
