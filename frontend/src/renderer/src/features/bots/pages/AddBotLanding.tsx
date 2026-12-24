import { useEffect } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { showToast } from '../../../shared/store/toastStore'
import Button from '../../../shared/ui/Button'
import { useAuthStore } from '../../auth/store/authStore'
import { InviteBackdrop } from '../../servers/components/InviteServerInfo'
import { parseBotId } from '../lib/addBotLink'
import { useAddBotStore } from '../store/addBotStore'

/**
 * /bots/<id>/adicionar. Com conta, abre a confirmação dentro do app; sem, pede
 * para entrar e a confirmação aparece depois (o addBotStore guarda o bot).
 */
export default function AddBotLanding(): React.JSX.Element {
  const botId = parseBotId(useParams().id)
  const loggedIn = useAuthStore((s) => Boolean(s.accessToken))
  useEffect(() => {
    if (botId) useAddBotStore.getState().open(botId)
    else showToast.error('Este link de bot não vale.')
  }, [botId])
  if (!botId || loggedIn) return <Navigate to="/" replace />
  return <SignInCard />
}

function SignInCard(): React.JSX.Element {
  const navigate = useNavigate()
  return (
    <div className="fixed inset-0 z-10 flex items-center justify-center overflow-y-auto bg-tertiary p-4">
      <InviteBackdrop className="fixed inset-0" />
      <main className="relative flex w-full max-w-sm flex-col gap-4 rounded-xl border border-subtle bg-modal p-6 text-center shadow-2xl sm:p-8">
        <h1 className="text-ds-lg font-bold text-strong">Adicionar um bot</h1>
        <p className="text-ds-sm text-secondary">
          Entre na sua conta da Salinha para ver o que o bot faz e escolher o servidor.
        </p>
        <Button size="lg" onClick={() => void navigate('/login')}>
          Entrar
        </Button>
        <Button size="lg" variant="secondary" onClick={() => void navigate('/register')}>
          Criar conta
        </Button>
      </main>
    </div>
  )
}
