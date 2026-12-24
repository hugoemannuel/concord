import { useEffect, useState } from 'react'
import Button from '../../../shared/ui/Button'
import Modal from '../../../shared/ui/Modal'
import SectionHeader from '../../../shared/ui/SectionHeader'
import Spinner from '../../../shared/ui/Spinner'
import { PlusIcon } from '../../../shared/ui/icons'
import { useNow } from '../../../shared/hooks/useNow'
import type { TokenDraft } from '../lib/tokenDraft'
import { useTokensStore } from '../store/tokensStore'
import NewToken from './NewToken'
import TokenForm from './TokenForm'
import TokenList from './TokenList'

/**
 * Criar um token, do botão até "Já guardei". O token fica só no estado deste
 * componente. Enquanto cria e enquanto ele está na tela, a janela não fecha por
 * Esc nem por clique fora: ele se perderia.
 */
function CreateToken(): React.JSX.Element {
  const permissions = useTokensStore((s) => s.permissions)
  const full = useTokensStore((s) => s.tokens.length >= s.max)
  const max = useTokensStore((s) => s.max)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [token, setToken] = useState<string | null>(null)

  const close = (): void => {
    setOpen(false)
    setToken(null)
  }
  const create = async (draft: TokenDraft): Promise<string | null> => {
    setBusy(true)
    const result = await useTokensStore.getState().create(draft)
    setBusy(false)
    if (!result.ok) return result.error
    setToken(result.token)
    return null
  }

  return (
    <>
      <div className="flex flex-col items-start gap-2">
        <Button icon={PlusIcon} disabled={full} onClick={() => setOpen(true)}>
          Criar token
        </Button>
        {full && (
          <p className="text-ds-sm text-muted">
            Você já tem {max} tokens, o máximo. Apague um para criar outro.
          </p>
        )}
      </div>
      <Modal
        open={open}
        title={token ? 'Token criado' : 'Criar token'}
        onClose={busy || token ? undefined : close}
      >
        {token ? (
          <NewToken token={token} onDone={close} />
        ) : (
          <TokenForm permissions={permissions} onCreate={create} onCancel={close} />
        )}
      </Modal>
    </>
  )
}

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
      </div>
      <Tokens />
    </section>
  )
}
