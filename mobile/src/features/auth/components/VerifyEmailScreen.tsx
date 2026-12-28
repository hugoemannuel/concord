import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator } from 'react-native'
import { night } from '../../../shared/theme/tokens'
import { getMe, verifyEmail } from '../api/auth'
import { AUTH_NOTES, lampLevel } from '../lib/authScene'
import { emailActionErrorMessage } from '../lib/loginError'
import { useAuthStore } from '../store/authStore'
import { AuthShell } from './AuthShell'
import { NightButton } from './NightControls'
import { NightTitle } from './NightParts'

type State = { kind: 'loading' } | { kind: 'ok' } | { kind: 'error'; message: string }

const INVALID: State = { kind: 'error', message: 'Este link é inválido ou expirou. Peça um novo.' }

/** Quem já está na conta neste aparelho deixa de ver o aviso de confirmar na hora. */
async function refreshUser(): Promise<void> {
  if (!useAuthStore.getState().accessToken) return
  // Sem rede agora: a próxima abertura do app atualiza.
  await getMe().then(useAuthStore.getState().setUser, () => {})
}

/** Confirma o código do link uma vez só. */
function useVerify(token: string): State {
  const [state, setState] = useState<State>(token ? { kind: 'loading' } : INVALID)
  const started = useRef(false)
  useEffect(() => {
    if (!token || started.current) return
    started.current = true
    verifyEmail(token)
      .then(() => {
        setState({ kind: 'ok' })
        return refreshUser()
      })
      .catch((err: unknown) => setState({ kind: 'error', message: emailActionErrorMessage(err) }))
  }, [token])
  return state
}

/** Link "confirmar e-mail" aberto no app (os textos da página do site). */
export function VerifyEmailScreen({ token, onDone }: { token: string; /** Vai para o app ou para o login. */ onDone: () => void }) {
  const state = useVerify(token)
  const authed = useAuthStore((s) => s.status === 'signedIn')
  if (state.kind === 'loading') {
    return (
      <AuthShell light={0.5}>
        <NightTitle before="Confirmando seu " mark="e-mail" after="…" />
        <ActivityIndicator color={night.light} />
      </AuthShell>
    )
  }
  if (state.kind === 'ok') {
    return (
      <AuthShell light={1} note={AUTH_NOTES.confirmado}>
        <NightTitle before="E-mail " mark="confirmado" after="!" sub="Prontinho. Convites e servidores liberados." />
        <NightButton title={authed ? 'Abrir a Salinha' : 'Entrar'} onPress={onDone} />
      </AuthShell>
    )
  }
  return (
    <AuthShell light={lampLevel('confirmado', 0, true)}>
      <NightTitle before="Não deu pra " mark="confirmar" sub={state.message} />
      <NightButton title={authed ? 'Voltar ao app e reenviar o e-mail' : 'Ir para o login'} onPress={onDone} />
    </AuthShell>
  )
}
