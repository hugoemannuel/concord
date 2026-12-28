// Cópia adaptada do desktop (frontend/src/renderer/src/features/plugins/components/PluginPanel.tsx): o painel vira uma tela cheia.
import { useEffect, useReducer, useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { IconButton } from '../../../shared/ui/IconButton'
import { KeyboardScreen } from '../../../shared/ui/KeyboardScreen'
import type { ServerPlugin } from '../api/plugins'
import { usePluginSession } from '../hooks/usePluginSession'
import type { PluginPlace } from '../lib/channelFeed'
import { initialPanelState, panelReducer, startLoadTimer, type PanelStatus } from '../lib/panelState'
import { effectivePermissions } from '../lib/permissions'
import { pluginFrame } from '../lib/pluginFrame'
import { PluginFrame } from './PluginFrame'
import { ReportPluginSheet } from './ReportPluginSheet'
import { SendConfirmSheet } from './SendConfirmSheet'
import { UnverifiedBadge } from './PluginBadges'

const PROBLEM = {
  failed: { text: 'Não deu para abrir este plugin agora.', action: 'Tentar de novo' },
  left: { text: 'O plugin tentou abrir outra página no lugar dele.', action: 'Abrir de novo' }
} as const

/** Por cima da página: abrindo, ou o que deu errado. */
function Cover({ status, onRetry }: { status: PanelStatus; onRetry: () => void }) {
  if (status === 'loaded') return null
  if (status === 'loading') {
    return (
      <View style={styles.cover}>
        <ActivityIndicator accessibilityLabel="Carregando" color={colors.textMuted} />
      </View>
    )
  }
  const { text, action } = PROBLEM[status]
  return (
    <View accessibilityRole="alert" style={styles.cover}>
      <Text style={styles.problem}>{text}</Text>
      <Button title={action} variant="secondary" onPress={onRetry} />
    </View>
  )
}

interface PluginScreenProps {
  plugin: ServerPlugin
  /** O canal em que ele foi aberto. */
  place: PluginPlace
  onBack: () => void
}

/** Um plugin aberto num canal: quem fez, a página isolada, o denunciar e a pergunta antes de cada envio. */
export function PluginScreen({ plugin, place, onBack }: PluginScreenProps) {
  const session = usePluginSession(plugin, place)
  const [state, dispatch] = useReducer(panelReducer, initialPanelState)
  const [reporting, setReporting] = useState(false)

  useEffect(() => {
    if (state.status !== 'loading') return undefined
    return startLoadTimer(() => dispatch('timeout'))
  }, [state.attempt, state.status])

  return (
    <KeyboardScreen style={styles.screen}>
      <View style={styles.header}>
        <IconButton icon="arrow-back" label="Voltar" onPress={onBack} />
        <View style={styles.titles}>
          <Text accessibilityRole="header" numberOfLines={1} style={styles.title}>
            {plugin.name}
          </Text>
          <UnverifiedBadge plugin={plugin} />
        </View>
        <IconButton icon="flag-outline" label="Denunciar plugin" onPress={() => setReporting(true)} />
      </View>
      <Text style={styles.author}>Plugin de @{plugin.author_username} · conteúdo de fora da Salinha</Text>
      <View style={styles.page}>
        {state.status === 'left' ? null : (
          <PluginFrame
            key={state.attempt}
            title={plugin.name}
            spec={pluginFrame(plugin)}
            permissions={effectivePermissions(plugin)}
            createHost={session.createHost}
            subscribe={session.subscribe}
            onLoad={() => dispatch('loaded')}
            // A página de fora (url) navega à vontade: o endereço é do autor.
            onLeft={() => plugin.source === 'hosted' && dispatch('left')}
            onCrash={() => dispatch('crashed')}
          />
        )}
        <Cover status={state.status} onRetry={() => dispatch('retry')} />
      </View>
      {session.sending !== null ? <SendConfirmSheet pluginName={plugin.name} channelName={place.channelName} text={session.sending} onAnswer={session.answerSend} /> : null}
      {reporting ? <ReportPluginSheet plugin={plugin} onClose={() => setReporting(false)} /> : null}
    </KeyboardScreen>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm },
  titles: { flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.sm },
  title: { flexShrink: 1, color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  author: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm, color: colors.textMuted, fontSize: fontSize.xs },
  page: { flex: 1, overflow: 'hidden' },
  cover: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.lg, backgroundColor: colors.bgPrimary },
  problem: { color: colors.textNormal, fontSize: fontSize.md, textAlign: 'center' }
})
