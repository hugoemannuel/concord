import Button from '../../../shared/ui/Button'
import Spinner from '../../../shared/ui/Spinner'
import { returnToProgram } from '../lib/returnToProgram'
import type { AuthorizationView } from '../store/authorizationStore'
import { AuthorizeFrame, AuthorizeMessage, HomeLink } from './AuthorizeFrame'
import ProposalForm, { type ProposalFormProps } from './ProposalForm'

type ViewOf<K extends AuthorizationView['kind']> = Extract<AuthorizationView, { kind: K }>

function ErrorView({
  view,
  onRetry
}: {
  view: ViewOf<'error'>
  onRetry: () => void
}): React.JSX.Element {
  const { message, returnUrl, retry } = view
  return (
    <div className="flex flex-col gap-5">
      <AuthorizeMessage role="alert" title="Não deu para ligar o programa">
        {message}
      </AuthorizeMessage>
      <div className="flex flex-col gap-2">
        {retry && (
          <Button size="lg" onClick={onRetry}>
            Tentar de novo
          </Button>
        )}
        {returnUrl && (
          <Button size="lg" variant="secondary" onClick={() => void returnToProgram(returnUrl)}>
            Voltar para o programa
          </Button>
        )}
        <HomeLink />
      </div>
    </div>
  )
}

function doneText({ returned }: ViewOf<'done'>, web: boolean): string {
  if (!returned) return 'O programa não abriu sozinho. Comece de novo por ele.'
  return web ? 'Pode fechar esta aba.' : 'Pode voltar para o programa.'
}

// Sem botão para voltar de novo: a resposta vale uma vez só, e repeti-la desliga o programa.
function DoneView({ view, web }: { view: ViewOf<'done'>; web: boolean }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-5">
      <AuthorizeMessage role="status" title={view.approved ? 'Programa ligado' : 'Pedido recusado'}>
        {doneText(view, web)}
      </AuthorizeMessage>
      <HomeLink />
    </div>
  )
}

function LoadingView(): React.JSX.Element {
  return (
    <p role="status" className="flex items-center gap-3 py-6 text-ds-sm text-secondary">
      <Spinner className="size-5" />
      Conferindo o pedido…
    </p>
  )
}

/** O cartão da página /autorizar em cada estado do pedido. */
export default function AuthorizeCard({
  view,
  web,
  onRetry,
  ...form
}: ProposalFormProps & {
  view: AuthorizationView
  /** No navegador (há uma aba para fechar) ou no aplicativo. */
  web: boolean
  onRetry: () => void
}): React.JSX.Element {
  return (
    <AuthorizeFrame>
      {view.kind === 'loading' && <LoadingView />}
      {view.kind === 'ready' && <ProposalForm proposal={view.proposal} {...form} />}
      {view.kind === 'error' && <ErrorView view={view} onRetry={onRetry} />}
      {view.kind === 'done' && <DoneView view={view} web={web} />}
    </AuthorizeFrame>
  )
}
