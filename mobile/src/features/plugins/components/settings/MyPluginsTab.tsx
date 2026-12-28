// Cópia adaptada do desktop (frontend/src/renderer/src/features/plugins/components/settings/MyPluginsTab.tsx): editar e testar é no computador.
import { useEffect, useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing, veil } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { LoadFailed } from '../../../../shared/ui/LoadFailed'
import { ComputerNote } from '../../../bots/components/ComputerNote'
import type { Plugin } from '../../api/plugins'
import { useMyPluginsStore } from '../../store/myPluginsStore'
import { PluginHeading } from '../PluginHeading'
import { StatusBadge } from '../PluginBadges'
import { SharePluginSheet } from './SharePluginSheet'

function MyPluginRow({ plugin }: { plugin: Plugin }) {
  const [sharing, setSharing] = useState(false)
  return (
    <View style={styles.card}>
      <PluginHeading plugin={plugin}>
        <StatusBadge plugin={plugin} />
      </PluginHeading>
      {plugin.review_note ? <Text style={styles.note}>Recado do time: {plugin.review_note}</Text> : null}
      {plugin.source === 'hosted' ? <Button title="Usar e compartilhar" label={`Usar e compartilhar ${plugin.name}`} variant="secondary" onPress={() => setSharing(true)} /> : null}
      {sharing ? <SharePluginSheet plugin={plugin} onClose={() => setSharing(false)} /> : null}
    </View>
  )
}

function MyPluginsList() {
  const plugins = useMyPluginsStore((s) => s.plugins)
  const failed = useMyPluginsStore((s) => s.failed)
  if (failed) return <LoadFailed text="Não foi possível carregar os seus plugins." onRetry={() => void useMyPluginsStore.getState().load()} />
  if (!plugins) return <ActivityIndicator accessibilityLabel="Carregando" color={colors.textMuted} />
  if (plugins.length === 0) return <Text style={styles.empty}>Você ainda não criou nenhum plugin.</Text>
  return plugins.map((p) => <MyPluginRow key={p.id} plugin={p} />)
}

/** Meus plugins: instalar, compartilhar, pedir a vitrine e apagar os que eu criei. */
export function MyPluginsTab() {
  useEffect(() => {
    void useMyPluginsStore.getState().load()
  }, [])
  return (
    <>
      <MyPluginsList />
      <ComputerNote>Criar e editar plugins é pelo computador ou pela web, em Configurações, Plugins:</ComputerNote>
    </>
  )
}

const styles = StyleSheet.create({
  card: { gap: spacing.md, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgSurface },
  note: { padding: spacing.md, borderRadius: radius.md, overflow: 'hidden', backgroundColor: veil(0.05), color: colors.textNormal, fontSize: fontSize.sm },
  empty: { color: colors.textMuted, fontSize: fontSize.sm }
})
