import { useMemo } from 'react'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Section } from '../../../team/components/kit/Blocks'
import { LoadPane, Notice } from '../../../team/components/kit/LoadPane'
import { ScrollPane } from '../../../team/components/kit/ScrollPane'
import { useLoad } from '../../../team/hooks/useLoad'
import { fetchPluginCode, type PluginCode } from '../../api/review'
import { codeChunks } from '../../lib/codeChunks'
import { PermissionList } from '../PermissionList'

const load = (key: string): Promise<PluginCode> => fetchPluginCode(...(JSON.parse(key) as [string, number]))

function Loaded({ code, version }: { code: PluginCode; version: number }) {
  const chunks = useMemo(() => codeChunks(code.html), [code.html])
  return (
    <FlatList
      style={styles.fill}
      contentContainerStyle={styles.content}
      data={chunks}
      keyExtractor={(_, i) => String(i)}
      ListHeaderComponent={
        <View style={styles.head}>
          <Notice>
            {code.name}: {code.description}
          </Notice>
          <Section title="Esta versão pede:">
            <PermissionList permissions={code.permissions} />
          </Section>
          <Section title={`Código da versão ${version}`} />
        </View>
      }
      renderItem={({ item }) => (
        <Text selectable style={styles.code}>
          {item}
        </Text>
      )}
    />
  )
}

/** O código de uma versão, em pedaços: até 512 KB sem travar a rolagem. */
export function PluginCodeView({ id, version }: { id: string; version: number }) {
  const { state, busy, reload } = useLoad(load, JSON.stringify([id, version]))
  if (state.status === 'ready') return <Loaded code={state.data} version={version} />
  return (
    <ScrollPane busy={busy} onReload={reload}>
      <LoadPane state={state} onRetry={reload} notFound="Este plugin não existe mais ou não está disponível para você.">
        {() => null}
      </LoadPane>
    </ScrollPane>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: spacing.lg },
  head: { gap: spacing.lg, paddingBottom: spacing.md },
  code: { color: colors.textNormal, fontFamily: 'monospace', fontSize: fontSize.xs }
})
