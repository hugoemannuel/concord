import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../../shared/store/toastStore'
import { colors, fontSize, MIN_TOUCH, radius, spacing, veil } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { LoadFailed } from '../../../../shared/ui/LoadFailed'
import { SwitchRow } from '../../../../shared/ui/SwitchRow'
import { useFriendsStore } from '../../../friends/store/friendsStore'
import { LegalFooter } from '../../../legal/components/LegalLinks'
import { RankVisibilityToggle } from '../../../rankprivacy/components/RankVisibilityToggle'
import { HistorySection } from '../../../messagepurge/components/HistorySection'
import { TelemetryPrivacyNote } from '../../../observability/components/TelemetryPrivacyNote'
import { UsagePrivacyNote } from '../../../usage/components/UsagePrivacyNote'
import { AgeGateSettings } from '../../../agegate/components/AgeGateSettings'
import { getPrivacy, updatePrivacy, type FriendRequestPolicy, type Privacy } from '../../../profile/api/users'

const POLICIES: { id: FriendRequestPolicy; title: string; description: string }[] = [
  { id: 'everyone', title: 'Todos', description: 'Qualquer pessoa com seu nome de usuário.' },
  { id: 'mutual_servers', title: 'Amigos de amigos e membros de servidores', description: 'Quem tem um amigo ou um servidor em comum com você.' },
  { id: 'mutual_friends', title: 'Amigos de amigos', description: 'Só quem tem pelo menos um amigo em comum com você.' },
  { id: 'nobody', title: 'Ninguém', description: 'Ninguém consegue te mandar pedido de amizade.' }
]

export function blockedLabel(count: number): string {
  if (count === 0) return 'Você não bloqueou ninguém.'
  return count === 1 ? '1 usuário bloqueado.' : `${count} usuários bloqueados.`
}

const errorText = (err: unknown): string => (err instanceof Error && err.message ? err.message : 'Não foi possível salvar.')

/** Carrega e salva na hora (otimista; volta ao anterior se o servidor recusar), como no desktop. */
function usePrivacy(): { privacy: Privacy | null; failed: boolean; saving: boolean; retry: () => void; save: (next: Privacy) => void } {
  const [privacy, setPrivacy] = useState<Privacy | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    let cancelled = false
    getPrivacy()
      .then((p) => !cancelled && setPrivacy(p))
      .catch(() => !cancelled && setFailed(true))
    return () => {
      cancelled = true
    }
  }, [attempt])
  const retry = (): void => {
    setFailed(false)
    setAttempt((n) => n + 1)
  }
  const save = (next: Privacy): void => {
    const previous = privacy
    setPrivacy(next)
    setSaving(true)
    updatePrivacy(next)
      .then(setPrivacy)
      .catch((err: unknown) => {
        setPrivacy(previous)
        showToast(errorText(err), 'error')
      })
      .finally(() => setSaving(false))
  }
  return { privacy, failed, saving, retry, save }
}

function PolicyOption({ policy, checked, disabled, onPress }: { policy: (typeof POLICIES)[number]; checked: boolean; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked, disabled }} accessibilityLabel={policy.title} disabled={disabled} onPress={onPress} style={[styles.option, checked && styles.optionOn]}>
      <View style={[styles.radio, checked && styles.radioOn]} />
      <View style={styles.texts}>
        <Text style={styles.optionTitle}>{policy.title}</Text>
        <Text style={styles.muted}>{policy.description}</Text>
      </View>
    </Pressable>
  )
}

/** Configurações → Privacidade e segurança: pedido de amizade, DMs de membros, bloqueados e os documentos. */
export function PrivacySection() {
  const { privacy, failed, saving, retry, save } = usePrivacy()
  const blocked = useFriendsStore((s) => s.blocked.length)
  useEffect(() => {
    if (useFriendsStore.getState().status === 'idle') void useFriendsStore.getState().load()
  }, [])
  if (failed) return <LoadFailed text="Não foi possível carregar a privacidade." onRetry={retry} />
  if (!privacy) return <ActivityIndicator color={colors.textMuted} />
  return (
    <View style={styles.body}>
      <View accessibilityRole="radiogroup" style={styles.section}>
        <Text style={styles.heading}>Quem pode te enviar pedido de amizade</Text>
        {POLICIES.map((p) => (
          <PolicyOption key={p.id} policy={p} checked={privacy.friend_request_policy === p.id} disabled={saving} onPress={() => save({ ...privacy, friend_request_policy: p.id })} />
        ))}
      </View>
      <View style={styles.section}>
        <Text style={styles.heading}>Mensagens diretas</Text>
        <SwitchRow
          title="Permitir DMs de membros de servidores"
          description="Quem não é seu amigo, mas está num servidor com você, pode te mandar mensagem direta. Amigos sempre podem."
          value={privacy.allow_server_dms}
          onChange={(value) => save({ ...privacy, allow_server_dms: value })}
        />
      </View>
      <View style={styles.section}>
        <Text style={styles.heading}>Ranks</Text>
        <RankVisibilityToggle />
      </View>
      <View style={styles.section}>
        <Text style={styles.heading}>Canais 18+</Text>
        <AgeGateSettings />
      </View>
      <HistorySection />
      <TelemetryPrivacyNote />
      <UsagePrivacyNote />
      <View style={styles.section}>
        <Text style={styles.heading}>Usuários bloqueados</Text>
        <Text style={styles.muted}>{blockedLabel(blocked)}</Text>
        <Button title="Ver bloqueados" variant="secondary" onPress={() => router.push({ pathname: '/amigos', params: { aba: 'bloqueados' } })} />
      </View>
      <View style={styles.section}>
        <Text style={styles.heading}>Política de privacidade</Text>
        <Text style={styles.muted}>O que guardamos, por quanto tempo, com quem compartilhamos e como excluir a sua conta estão na Política de privacidade e nos Termos de uso.</Text>
        <LegalFooter />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  body: { gap: spacing.xl },
  section: { gap: spacing.sm },
  heading: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '600' },
  option: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgSurface },
  optionOn: { backgroundColor: veil(0.1) },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: colors.interactiveMuted },
  radioOn: { borderColor: colors.brand, borderWidth: 6 },
  texts: { flex: 1, minWidth: 0 },
  optionTitle: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '500' },
  muted: { color: colors.textMuted, fontSize: fontSize.sm }
})
