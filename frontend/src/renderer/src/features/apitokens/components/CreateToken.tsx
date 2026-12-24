import { useState } from 'react'
import Button from '../../../shared/ui/Button'
import Modal from '../../../shared/ui/Modal'
import { PlusIcon } from '../../../shared/ui/icons'
import type { Permission } from '../../oauth/api/authorization'
import type { TokenDraft } from '../lib/tokenDraft'
import { useTokensStore } from '../store/tokensStore'
import NewToken from './NewToken'
import TokenForm from './TokenForm'

/** O botão de criar; no limite, trava e diz por quê. */
export function CreateTokenButton({
  count,
  max,
  onClick
}: {
  count: number
  max: number
  onClick: () => void
}): React.JSX.Element {
  const full = count >= max
  return (
    <div className="flex flex-col items-start gap-2">
      <Button icon={PlusIcon} disabled={full} onClick={onClick}>
        Criar token
      </Button>
      {full && (
        <p className="text-ds-sm text-muted">
          Você já tem {max} tokens, o máximo. Apague um para criar outro.
        </p>
      )}
    </div>
  )
}

/** O que a janela mostra: o formulário e, depois de criar, o token. */
export function TokenDialogBody({
  token,
  permissions,
  onCreate,
  onClose
}: {
  token: string | null
  permissions: Permission[]
  onCreate: (draft: TokenDraft) => Promise<string | null>
  onClose: () => void
}): React.JSX.Element {
  if (token) return <NewToken token={token} onDone={onClose} />
  return <TokenForm permissions={permissions} onCreate={onCreate} onCancel={onClose} />
}

/**
 * Criar um token, do botão até "Já guardei". O token fica só no estado deste
 * componente. Enquanto cria e enquanto ele está na tela, a janela não fecha por
 * Esc nem por clique fora: ele se perderia.
 */
export default function CreateToken(): React.JSX.Element {
  const { permissions, tokens, max } = useTokensStore()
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
  const locked = busy || token !== null

  return (
    <>
      <CreateTokenButton count={tokens.length} max={max} onClick={() => setOpen(true)} />
      <Modal
        open={open}
        title={token ? 'Token criado' : 'Criar token'}
        onClose={locked ? undefined : close}
      >
        <TokenDialogBody
          token={token}
          permissions={permissions}
          onCreate={create}
          onClose={close}
        />
      </Modal>
    </>
  )
}
