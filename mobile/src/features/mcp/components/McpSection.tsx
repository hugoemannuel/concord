import { Ionicons } from '@expo/vector-icons'
import { useEffect, useState } from 'react'
import { ActivityIndicator, AppState, Pressable, StyleSheet, Text, View } from 'react-native'
import { useNow } from '../../../shared/hooks/useNow'
import { copyText } from '../../../shared/lib/copyText'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { LoadFailed } from '../../../shared/ui/LoadFailed'
import { SettingsBlock } from '../../../shared/ui/SettingsBlock'
import { LinkField } from '../../invitelinks/components/LinkField'
import { askPhrase } from '../lib/askPhrase'
import { useConnectionsStore } from '../store/connectionsStore'
import { ConnectionList } from './ConnectionList'
import { SetupGuide } from './SetupGuide'

/** A frase pronta: é tudo o que a maioria precisa. */
function AskBox({ mcpUrl }: { mcpUrl: string }) {
  const phrase = askPhrase(mcpUrl)
  return (
    <View style={styles.ask}>
      <Text selectable style={styles.phrase}>
        {phrase}
      </Text>
      <Button title="Copiar frase" onPress={() => void copyText(phrase, 'Copiado.')} />
    </View>
  )
}

/** O passo a passo, fechado até a pessoa pedir. */
function GuideFold({ mcpUrl }: { mcpUrl: string }) {
  const [open, setOpen] = useState(false)
  return (
    <View style={styles.fold}>
      <Pressable accessibilityRole="button" accessibilityLabel="Não conectou? Veja o passo a passo" accessibilityState={{ expanded: open }} onPress={() => setOpen((v) => !v)} style={styles.foldTitle}>
        <Text style={styles.foldText}>Não conectou? Veja o passo a passo</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.interactiveNormal} />
      </Pressable>
      {open ? (
        <>
          <LinkField label="Endereço para a IA" link={mcpUrl} />
          <SetupGuide mcpUrl={mcpUrl} />
        </>
      ) : null}
    </View>
  )
}

function Ready() {
  const { mcpUrl, connections, disconnect } = useConnectionsStore()
  const now = useNow()
  return (
    <>
      <AskBox mcpUrl={mcpUrl} />
      {connections.length > 0 ? (
        <SettingsBlock title="IAs ligadas">
          <ConnectionList connections={connections} now={now} onDisconnect={disconnect} />
        </SettingsBlock>
      ) : null}
      <GuideFold mcpUrl={mcpUrl} />
      <Text style={styles.muted}>Confira antes de deixar a IA apagar, expulsar ou enviar algo por você.</Text>
    </>
  )
}

/** Configurações → IA (MCP): ligar uma IA à conta (docs/adr/0130). */
export function McpSection() {
  const status = useConnectionsStore((s) => s.status)
  useEffect(() => {
    const { load, refresh } = useConnectionsStore.getState()
    void load()
    // A pessoa liga a IA no navegador ou em outro app e volta: a lista já vem atualizada.
    const sub = AppState.addEventListener('change', (next) => next === 'active' && void refresh())
    return () => sub.remove()
  }, [])
  return (
    <View style={styles.section}>
      <Text style={styles.intro}>Sua IA pode criar e configurar servidores para você. Copie a frase e mande para ela, no Claude, no ChatGPT ou em outra:</Text>
      {status === 'loading' ? <ActivityIndicator accessibilityLabel="Carregando" color={colors.textMuted} /> : null}
      {status === 'error' ? <LoadFailed text="Não deu para carregar. Confira a internet e tente de novo." onRetry={() => void useConnectionsStore.getState().load()} /> : null}
      {status === 'ready' ? <Ready /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.xl },
  intro: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20 },
  ask: { gap: spacing.lg, padding: spacing.lg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  phrase: { color: colors.textStrong, fontSize: fontSize.md },
  fold: { gap: spacing.lg },
  foldTitle: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  foldText: { flex: 1, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  muted: { color: colors.textMuted, fontSize: fontSize.sm }
})
