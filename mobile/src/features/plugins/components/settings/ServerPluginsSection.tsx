// Cópia adaptada do desktop (frontend/src/renderer/src/features/plugins/components/PluginsSettingsSection.tsx): criar é no computador.
import { useState, type ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { ConfirmSheet } from '../../../../shared/ui/ConfirmSheet'
import { ComputerNote } from '../../../bots/components/ComputerNote'
import { LoadGate } from '../../../bots/components/LoadGate'
import { Panel } from '../../../bots/components/Panel'
import { useLoad } from '../../../bots/hooks/useLoad'
import type { Plugin, ServerPlugin } from '../../api/plugins'
import { usePluginBusy, type PluginBusy } from '../../hooks/usePluginBusy'
import { availablePlugins, installAction, uninstallAction } from '../../lib/pluginSettingsActions'
import { usePluginsStore } from '../../store/pluginsStore'
import { PluginHeading } from '../PluginHeading'

const NONE: ServerPlugin[] = []

function Card({ plugin, children }: { plugin: Plugin; children: ReactNode }) {
  return (
    <View style={styles.card}>
      <PluginHeading plugin={plugin} />
      {children}
    </View>
  )
}

interface RowProps<T extends Plugin> {
  serverId: string
  plugin: T
  busy: PluginBusy
}

function InstalledRow({ serverId, plugin, busy }: RowProps<ServerPlugin>) {
  const [asking, setAsking] = useState(false)
  const uninstall = () => busy.exclusive(plugin.id, () => uninstallAction(serverId, plugin.id))
  // Quem guarda dados pergunta antes: desinstalar apaga o que está guardado.
  const keepsData = plugin.permissions.includes('armazenamento')
  return (
    <Card plugin={plugin}>
      <Button title="Desinstalar" label={`Desinstalar ${plugin.name}`} variant="secondary" loading={busy.ids.has(plugin.id)} onPress={() => (keepsData ? setAsking(true) : void uninstall())} />
      {asking ? (
        <ConfirmSheet title={`Desinstalar ${plugin.name}?`} confirmLabel="Desinstalar" onConfirm={uninstall} onClose={() => setAsking(false)}>
          O que o plugin guardou neste servidor vai ser apagado. Não dá para desfazer.
        </ConfirmSheet>
      ) : null}
    </Card>
  )
}

function AvailableRow({ serverId, plugin, busy }: RowProps<Plugin>) {
  const install = () => void busy.exclusive(plugin.id, () => installAction(serverId, plugin.id))
  return (
    <Card plugin={plugin}>
      <Button title="Instalar" label={`Instalar ${plugin.name}`} loading={busy.ids.has(plugin.id)} onPress={install} />
    </Card>
  )
}

function Lists({ serverId }: { serverId: string }) {
  const installed = usePluginsStore((s) => s.byServer[serverId]) ?? NONE
  const available = availablePlugins(usePluginsStore((s) => s.catalog), installed)
  const busy = usePluginBusy()
  return (
    <>
      <Panel title="Instalados neste servidor">
        {installed.length === 0 ? <Text style={styles.muted}>Nenhum plugin instalado neste servidor ainda.</Text> : null}
        {installed.map((p) => (
          <InstalledRow key={p.id} serverId={serverId} plugin={p} busy={busy} />
        ))}
        <Text style={styles.hint}>Instalar só deixa o plugin disponível. Cada membro liga o que quiser em Plugins, nas opções do canal.</Text>
      </Panel>
      {available.length > 0 ? (
        <Panel title="Disponíveis">
          {available.map((p) => (
            <AvailableRow key={p.id} serverId={serverId} plugin={p} busy={busy} />
          ))}
        </Panel>
      ) : null}
    </>
  )
}

/** As duas listas moram no store (os eventos ao vivo as mantêm em dia); aqui só se sabe se já chegaram. */
async function loadLists(serverId: string): Promise<true> {
  const { load, loadCatalog } = usePluginsStore.getState()
  await Promise.all([load(serverId), loadCatalog()])
  return true
}

/** Configurações do servidor, Plugins: instalar e desinstalar. Cada membro liga os seus nas opções do canal. */
export function ServerPluginsSection({ serverId }: { serverId: string }) {
  const loaded = useLoad(serverId, () => loadLists(serverId))
  return (
    <>
      <LoadGate state={loaded} failedText="Não foi possível carregar os plugins.">
        {() => <Lists serverId={serverId} />}
      </LoadGate>
      <Panel title="Não achou o que queria?" hint="Crie o seu, com ou sem saber programar, e instale aqui na hora.">
        <ComputerNote>Criar e editar plugins é pelo computador ou pela web, em Configurações, Plugins:</ComputerNote>
      </Panel>
    </>
  )
}

const styles = StyleSheet.create({
  card: { gap: spacing.md, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgInput },
  muted: { color: colors.textMuted, fontSize: fontSize.sm },
  hint: { color: colors.textMuted, fontSize: fontSize.xs, lineHeight: 18 }
})
