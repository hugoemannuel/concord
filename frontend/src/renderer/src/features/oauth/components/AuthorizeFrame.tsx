import { Link } from 'react-router-dom'
import { SalinhaMarkIcon } from '../../../shared/ui/icons'

/** Cartão no meio da tela, fora da casca do app; rola inteiro quando não cabe. */
export function AuthorizeFrame({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="h-full overflow-y-auto bg-tertiary pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <div className="flex min-h-full items-center justify-center p-3 sm:p-6">
        <main className="w-full max-w-md rounded-xl border border-subtle bg-modal p-4 shadow-2xl shadow-black/40 sm:p-6">
          <p className="mb-4 flex items-center gap-2 text-ds-sm font-semibold text-secondary">
            <SalinhaMarkIcon size={20} />
            Salinha
          </p>
          {children}
        </main>
      </div>
    </div>
  )
}

/** Título e texto dos estados sem escolha (erro, pronto). */
export function AuthorizeMessage({
  title,
  role,
  children
}: {
  title: string
  role: 'alert' | 'status'
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <div role={role}>
      <h1 className="text-balance break-words text-ds-lg font-semibold text-strong">{title}</h1>
      <p className="mt-2 break-words text-ds-sm leading-relaxed text-secondary">{children}</p>
    </div>
  )
}

/** Link com cara de botão secundário, na largura do cartão. */
export function CardLink({
  to,
  children
}: {
  to: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <Link
      to={to}
      className="focus-ring flex min-h-11 w-full items-center justify-center rounded-md bg-fg/10 px-4 text-ds-sm font-medium text-strong transition-colors hover:bg-fg/15"
    >
      {children}
    </Link>
  )
}

export function HomeLink(): React.JSX.Element {
  return <CardLink to="/">Ir para a Salinha</CardLink>
}
