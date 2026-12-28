import { useEffect } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MAX_CONTENT_WIDTH, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { useAuthStore } from '../../auth/store/authStore'
import { usePendingLinkStore } from '../../links/store/pendingLinkStore'
import { signOutHere } from '../../settings/lib/signOut'
import { authorizeHref, authorizePath, type AuthorizeRequest } from '../lib/authorizeRequest'
import { useAuthorizationStore } from '../store/authorizationStore'
import { AuthorizeCard, AuthorizeMessage } from './AuthorizeCard'

/** Sai desta conta e volta ao pedido depois de entrar na outra. */
async function switchAccount(request: AuthorizeRequest): Promise<void> {
  await signOutHere()
  // Só depois de sair: com alguém logado o link pendente abriria na hora.
  usePendingLinkStore.getState().set(authorizeHref(authorizePath(request)))
}

function Pending({ request, onHome }: { request: AuthorizeRequest; onHome: () => void }) {
  const user = useAuthStore((s) => s.user)
  const { request: loaded, view, granted, sending, notice, load, toggle, decide } = useAuthorizationStore()
  useEffect(() => void load(request), [load, request])
  if (!user) return null
  return (
    <AuthorizeCard
      // O pedido anterior pode ainda estar no store no primeiro desenho.
      view={loaded === request ? view : { kind: 'loading' }}
      user={user}
      granted={granted}
      sending={sending}
      notice={notice}
      onToggle={toggle}
      onDecide={(approve) => void decide(approve)}
      onRetry={() => void load(request)}
      onSwitchAccount={() => void switchAccount(request)}
      onHome={onHome}
    />
  )
}

/** /autorizar?…: um programa (Claude, Cursor...) pede para usar a conta (docs/adr/0130). `request` null = link sem o programa. */
export function AuthorizeScreen({ request, onHome }: { request: AuthorizeRequest | null; onHome: () => void }) {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.brand}>Salinha</Text>
      {request ? (
        <Pending request={request} onHome={onHome} />
      ) : (
        <View style={styles.incomplete}>
          <AuthorizeMessage alert title="Não deu para ligar o programa">
            Este link está incompleto. Comece de novo pelo programa que você quer ligar.
          </AuthorizeMessage>
          <Button title="Ir para a Salinha" variant="secondary" onPress={onHome} />
        </View>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary },
  content: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', gap: spacing.lg, padding: spacing.lg },
  brand: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: '700' },
  incomplete: { gap: spacing.md }
})
