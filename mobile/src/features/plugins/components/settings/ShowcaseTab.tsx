// Cópia adaptada do desktop (frontend/src/renderer/src/features/plugins/components/settings/ShowcaseTab.tsx).
import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { LoadGate } from '../../../bots/components/LoadGate'
import { useLoad } from '../../../bots/hooks/useLoad'
import { fetchCatalog, type Plugin } from '../../api/plugins'
import { InstallPluginSheet } from '../InstallPlugin'
import { PluginHeading } from '../PluginHeading'

function ShowcaseCard({ plugin }: { plugin: Plugin }) {
  const [installing, setInstalling] = useState(false)
  return (
    <View style={styles.card}>
      <PluginHeading plugin={plugin} />
      <Button title="Instalar num servidor" label={`Instalar ${plugin.name} num servidor`} onPress={() => setInstalling(true)} />
      {installing ? <InstallPluginSheet plugin={plugin} onClose={() => setInstalling(false)} /> : null}
    </View>
  )
}

/** A vitrine: o que o time da Salinha conferiu e aprovou. */
export function ShowcaseTab() {
  const catalog = useLoad('vitrine', fetchCatalog)
  return (
    <LoadGate state={catalog} failedText="Não foi possível carregar a vitrine.">
      {(plugins) => (
        <>
          <Text style={styles.intro}>O time da Salinha conferiu cada um destes.</Text>
          {plugins.length === 0 ? <Text style={styles.empty}>Ainda não há plugins na vitrine. O seu pode ser o primeiro.</Text> : null}
          {plugins.map((p) => (
            <ShowcaseCard key={p.id} plugin={p} />
          ))}
        </>
      )}
    </LoadGate>
  )
}

const styles = StyleSheet.create({
  card: { gap: spacing.md, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgSurface },
  intro: { color: colors.textSecondary, fontSize: fontSize.sm },
  empty: { color: colors.textMuted, fontSize: fontSize.sm }
})
