import { Link } from 'react-router-dom'
import { ArrowLeftIcon } from '../../../shared/ui/icons'
import MobileNavButton from './MobileNavButton'

// O primeiro <header> da página abre espaço à esquerda para o "voltar" e rola
// na horizontal se os botões não couberem. Sem `back`, isso só vale no celular.
const ALWAYS =
  'relative h-full w-full [&_header]:overflow-x-auto [&_header]:pl-14 [&_header>*]:shrink-0'
const MOBILE_ONLY =
  'relative h-full w-full max-md:[&_header]:overflow-x-auto max-md:[&_header]:pl-14 max-md:[&_header>*]:shrink-0'

/**
 * Moldura que põe o "voltar" no canto do cabeçalho de uma página, sem mexer
 * nela. Com `back`, um link para aquela tela (em qualquer largura); sem, só no
 * celular, o botão que volta para canais e conversas.
 */
function BackFrame({
  back,
  children
}: {
  back: { to: string; label: string } | null
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <div className={back ? ALWAYS : MOBILE_ONLY}>
      {children}
      {back ? (
        <Link
          to={back.to}
          aria-label={back.label}
          title={back.label}
          className="absolute left-4 top-2 z-10 flex size-10 items-center justify-center rounded-lg text-secondary transition-colors hover:bg-fg/10 hover:text-strong focus-ring"
        >
          <ArrowLeftIcon className="size-5" />
        </Link>
      ) : (
        <div className="absolute left-4 top-2 z-10 md:hidden">
          <MobileNavButton className="bg-primary" />
        </div>
      )}
    </div>
  )
}

export default BackFrame
