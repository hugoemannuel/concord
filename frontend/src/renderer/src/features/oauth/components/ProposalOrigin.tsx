import { AlertCircleIcon, CheckIcon } from '../../../shared/ui/icons'
import type { Proposal } from '../api/authorization'

function Notice({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <p className="flex gap-2 rounded-lg bg-warning/10 px-3 py-2.5 text-ds-sm leading-relaxed text-normal">
      <AlertCircleIcon size={20} className="mt-0.5 shrink-0 text-warning" />
      <span className="min-w-0">{children}</span>
    </p>
  )
}

function Host({ children }: { children: string }): React.JSX.Element {
  return <bdi className="break-all font-semibold text-strong">{children}</bdi>
}

/** Quem pede: o domínio conferido ou o aviso de que ninguém garante quem é. */
function Identity({ host }: { host: string }): React.JSX.Element {
  if (!host) {
    return (
      <Notice>
        A Salinha não conferiu quem é este programa. O nome acima foi ele que informou. Só continue
        se foi você que começou este pedido.
      </Notice>
    )
  }
  return (
    <p className="flex gap-2 text-ds-sm text-secondary">
      <CheckIcon size={20} className="shrink-0 text-success" />
      <span className="min-w-0">
        A Salinha conferiu: o pedido é de <Host>{host}</Host>.
      </span>
    </p>
  )
}

/** Para onde a pessoa vai depois de responder. */
function Destination({ redirect }: { redirect: Proposal['redirect'] }): React.JSX.Element {
  if (redirect.kind === 'loopback') {
    return (
      <Notice>
        O pedido veio de um programa neste computador. Só continue se você acabou de ligar esse
        programa. Depois, você volta para <Host>{redirect.host}</Host>.
      </Notice>
    )
  }
  return (
    <p className="text-ds-sm text-secondary">
      {redirect.kind === 'app'
        ? 'Depois, abre o programa instalado neste aparelho: '
        : 'Depois, você volta para '}
      <Host>{redirect.host}</Host>.
    </p>
  )
}

export default function ProposalOrigin({ proposal }: { proposal: Proposal }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-3">
      <h1 className="line-clamp-3 break-words text-ds-lg font-semibold text-strong">
        Ligar <bdi>{proposal.client.name || 'Programa sem nome'}</bdi> à sua conta?
      </h1>
      <Identity host={proposal.client.host} />
      <Destination redirect={proposal.redirect} />
    </div>
  )
}
