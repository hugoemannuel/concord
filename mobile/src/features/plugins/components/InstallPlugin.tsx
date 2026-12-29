// Cópia adaptada do desktop (frontend/src/renderer/src/features/plugins/components/InstallPlugin.tsx).
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { LoadGate } from '../../bots/components/LoadGate'
import { useLoad } from '../../bots/hooks/useLoad'
import { fetchInstallTargets, type InstallTarget, type Plugin } from '../api/plugins'
import { useAction } from '../hooks/useAction'
import { usePluginsStore } from '../store/pluginsStore'
import { PermissionList } from './PermissionList'
import { UnverifiedNotice } from './PluginBadges'

function TargetRow({ plugin, target, onInstalled }: { plugin: Plugin; target: InstallTarget; onInstalled: () => void }) {
  const { busy, run } = useAction()
  const install = () =>
    run(async () => {
      await usePluginsStore.getState().install(target.id, plugin.id)
      onInstalled()
    })
  const title = target.installed ? 'Instalado' : 'Instalar'
  return (
    <View style={styles.row}>
      <Avatar name={target.name} uri={target.icon_url} size={32} square />
      <Text numberOfLines={2} style={styles.name}>
        {target.name}
      </Text>
      <Button title={title} label={`${title} em ${target.name}`} variant={target.installed ? 'secondary' : 'primary'} disabled={target.installed} loading={busy} onPress={install} />
    </View>
  )
}

function Targets({ plugin }: { plugin: Plugin }) {
  const targets = useLoad(plugin.id, () => fetchInstallTargets(plugin.id))
  return (
    <LoadGate state={targets} failedText="Não foi possível carregar os seus servidores.">
      {(list) =>
        list.length === 0 ? (
          <Text style={styles.muted}>Você não gerencia nenhum servidor. Mande o link deste plugin para quem gerencia.</Text>
        ) : (
          list.map((t) => <TargetRow key={t.id} plugin={plugin} target={t} onInstalled={targets.reload} />)
        )
      }
    </LoadGate>
  )
}

/** O que o plugin pede e em quais servidores a pessoa pode instalar. */
export function InstallPlugin({ plugin }: { plugin: Plugin }) {
  return (
    <>
      <UnverifiedNotice plugin={plugin} />
      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.title}>
          O que ele vai poder fazer
        </Text>
        <PermissionList permissions={plugin.permissions} />
      </View>
      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.title}>
          Instalar em
        </Text>
        <Targets plugin={plugin} />
        <Text style={styles.hint}>Instalar só deixa o plugin disponível. Cada membro decide se liga, em Plugins, nas opções do canal.</Text>
      </View>
    </>
  )
}

/** Instalar um plugin num servidor, a partir da lista ou da vitrine. */
export function InstallPluginSheet({ plugin, onClose }: { plugin: Plugin; onClose: () => void }) {
  return (
    <ModalSheet title={`Instalar ${plugin.name}`} onClose={onClose}>
      <InstallPlugin plugin={plugin} />
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  title: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  row: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  name: { flex: 1, color: colors.textStrong, fontSize: fontSize.sm },
  muted: { color: colors.textMuted, fontSize: fontSize.sm },
  hint: { color: colors.textMuted, fontSize: fontSize.xs, lineHeight: 18 }
})
