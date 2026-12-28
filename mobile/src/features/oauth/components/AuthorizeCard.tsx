import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { returnToProgram } from '../lib/returnToProgram'
import type { AuthorizationView } from '../store/authorizationStore'
import { ProposalForm, type ProposalFormProps } from './ProposalForm'

type ViewOf<K extends AuthorizationView['kind']> = Extract<AuthorizationView, { kind: K }>

/** Título e texto dos estados sem escolha (erro, pronto). */
export function AuthorizeMessage({ title, alert = false, children }: { title: string; alert?: boolean; children: string }) {
  return (
    <View accessibilityRole={alert ? 'alert' : undefined} accessibilityLiveRegion="polite" style={styles.message}>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      <Text style={styles.text}>{children}</Text>
    </View>
  )
}

function ErrorView({ view, onRetry, onHome }: { view: ViewOf<'error'>; onRetry: () => void; onHome: () => void }) {
  const { message, returnUrl, retry } = view
  return (
    <View style={styles.state}>
      <AuthorizeMessage alert title="Não deu para ligar o programa">
        {message}
      </AuthorizeMessage>
      {retry ? <Button title="Tentar de novo" onPress={onRetry} /> : null}
      {returnUrl ? <Button title="Voltar para o programa" variant="secondary" onPress={() => void returnToProgram(returnUrl)} /> : null}
      <Button title="Ir para a Salinha" variant="secondary" onPress={onHome} />
    </View>
  )
}

// Sem botão para voltar de novo: a resposta vale uma vez só, e repeti-la desliga o programa.
function DoneView({ view, onHome }: { view: ViewOf<'done'>; onHome: () => void }) {
  return (
    <View style={styles.state}>
      <AuthorizeMessage title={view.approved ? 'Programa ligado' : 'Pedido recusado'}>{view.returned ? 'Pode voltar para o programa.' : 'O programa não abriu sozinho. Comece de novo por ele.'}</AuthorizeMessage>
      <Button title="Ir para a Salinha" variant="secondary" onPress={onHome} />
    </View>
  )
}

function LoadingView() {
  return (
    <View accessibilityLiveRegion="polite" style={styles.loading}>
      <ActivityIndicator color={colors.textMuted} />
      <Text style={styles.text}>Conferindo o pedido…</Text>
    </View>
  )
}

interface AuthorizeCardProps extends ProposalFormProps {
  view: AuthorizationView
  onRetry: () => void
  onHome: () => void
}

/** A tela /autorizar em cada estado do pedido. */
export function AuthorizeCard({ view, onRetry, onHome, ...form }: AuthorizeCardProps) {
  if (view.kind === 'loading') return <LoadingView />
  if (view.kind === 'ready') return <ProposalForm proposal={view.proposal} {...form} />
  if (view.kind === 'error') return <ErrorView view={view} onRetry={onRetry} onHome={onHome} />
  return <DoneView view={view} onHome={onHome} />
}

const styles = StyleSheet.create({
  message: { gap: spacing.sm, marginBottom: spacing.sm },
  state: { gap: spacing.md },
  title: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  text: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20 },
  loading: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl }
})
