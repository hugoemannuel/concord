import { useEffect } from 'react'
import Button from '../../../shared/ui/Button'
import SectionHeader from '../../../shared/ui/SectionHeader'
import Spinner from '../../../shared/ui/Spinner'
import { useNow } from '../../../shared/hooks/useNow'
import DevDocsLink from '../../bots/components/DevDocsLink'
import { useTokensStore } from '../store/tokensStore'
import CreateToken from './CreateToken'
import TokenList from './TokenList'

function Tokens(): React.JSX.Element {
  const { status, tokens, load, remove } = useTokensStore()
  const now = useNow()
  if (status === 'loading') {
    return (
      <p role="status" className="flex items-center gap-3 text-ds-sm text-secondary">
        <Spinner />
        Carregando…
      </p>
    )
  }
  if (status === 'error') {
    return (
      <div className="flex flex-col items-start gap-3">
        <p role="alert" className="text-ds-sm text-danger">
          Não deu para carregar. Confira a internet e tente de novo.
        </p>
        <Button variant="secondary" onClick={() => void load()}>
          Tentar de novo
        </Button>
      </div>
    )
  }
  return (
    <>
      <TokenList tokens={tokens} now={now} onRemove={remove} />
      <CreateToken />
    </>
  )
}

/** Tokens pessoais, para a seção "Bots e API" das Configurações. Sem props. */
export default function PersonalTokensSection(): React.JSX.Element {
  useEffect(() => void useTokensStore.getState().load(), [])
  return (
    <section className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-col gap-2">
        <SectionHeader>Tokens pessoais</SectionHeader>
        <p className="text-ds-sm leading-relaxed text-secondary">
          Um token deixa um programa seu usar a Salinha pela sua conta, só com as permissões que
          você marcar.
        </p>
        <DevDocsLink page="api">Ver a referência da API</DevDocsLink>
      </div>
      <Tokens />
    </section>
  )
}
