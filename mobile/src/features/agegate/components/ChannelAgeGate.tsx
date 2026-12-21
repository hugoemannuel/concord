import { useEffect, useState, type ReactNode } from 'react'
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { useServersStore } from '../../servers/store/serversStore'
import { useChannelGate } from '../hooks/useChannelGate'
import { AGE_BADGE, gateReason } from '../lib/ageGate'
import { useAgeGateStore } from '../store/ageGateStore'

const ASK =
  'O conteúdo pode não ser adequado para menores de idade. Ao continuar, você declara que tem 18 anos ou mais. A resposta vale para todos os canais 18+ e dá para desfazer em Configurações, Privacidade e segurança.'

interface ChannelAgeGateProps {
  channelId: string
  serverId?: string
  onBack: () => void
  children: ReactNode
}

/** Cobre o canal 18+ até a pessoa confirmar a idade (uma vez, guardada no servidor). O chat nem monta antes disso. */
export function ChannelAgeGate({ channelId, serverId, onBack, children }: ChannelAgeGateProps) {
  const restricted = useServersStore((s) => s.channelsByServer[serverId ?? '']?.find((c) => c.id === channelId)?.age_restricted === true)
  // Aberto por uma notificação, os canais podem não ter chegado: sem eles não dá para saber se é 18+.
  const unknown = useServersStore((s) => Boolean(serverId) && s.channelsByServer[serverId ?? ''] === undefined)
  useEffect(() => {
    if (unknown && serverId) void useServersStore.getState().loadChannels(serverId)
  }, [unknown, serverId])
  const view = useChannelGate(restricted, channelId)
  const state = useAgeGateStore((s) => s.state)
  const [busy, setBusy] = useState(false)

  if (view === 'open') return <>{children}</>

  const confirm = async (): Promise<void> => {
    setBusy(true)
    try {
      await useAgeGateStore.getState().confirm()
    } catch {
      showToast('Não foi possível confirmar. Tente de novo.', 'error')
      // A recusa (menor, data trocada) muda o aviso para o motivo certo.
      void useAgeGateStore.getState().load()
    } finally {
      setBusy(false)
    }
  }

  if (view === 'loading') {
    return (
      <View style={styles.screen}>
        <ActivityIndicator color={colors.textMuted} accessibilityLabel="Carregando" />
      </View>
    )
  }
  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.screen}>
      <Text style={styles.badge}>{AGE_BADGE}</Text>
      <Text accessibilityRole="header" style={styles.title}>
        Este canal é para maiores de 18 anos
      </Text>
      <Text style={styles.text}>{view === 'ask' ? ASK : gateReason(state)}</Text>
      <View style={styles.actions}>
        {view === 'ask' ? <Button title="Tenho 18 anos ou mais" onPress={() => void confirm()} disabled={busy} /> : null}
        <Button title="Voltar" variant="secondary" onPress={onBack} />
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bgPrimary },
  screen: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg, padding: spacing.xl, backgroundColor: colors.bgPrimary },
  badge: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  title: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700', textAlign: 'center' },
  text: { color: colors.textMuted, fontSize: fontSize.md, textAlign: 'center' },
  actions: { alignSelf: 'stretch', gap: spacing.sm }
})
