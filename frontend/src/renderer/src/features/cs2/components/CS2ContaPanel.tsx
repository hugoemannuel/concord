import { useEffect, useState, type FormEvent } from 'react'
import Button from '../../../shared/ui/Button'
import Input from '../../../shared/ui/Input'
import SectionHeader from '../../../shared/ui/SectionHeader'
import type { CS2AccountView } from '../api/cs2'
import { useCS2Store } from '../store/cs2Store'

interface PanelProps {
  view: CS2AccountView
  busy: boolean
  error: string | null
  onSave: (nickname: string) => void
  onUnlink: () => void
}

/** Nickname da FACEIT, salvar e desvincular (sem store). */
export function CS2ContaPanel({
  view,
  busy,
  error,
  onSave,
  onUnlink
}: PanelProps): React.JSX.Element {
  const [nickname, setNickname] = useState(view.nickname)

  const submit = (e: FormEvent): void => {
    e.preventDefault()
    onSave(nickname)
  }

  return (
    <section className="flex flex-col gap-4">
      <SectionHeader as="h3">Counter-Strike 2</SectionHeader>
      <p className="text-ds-sm text-secondary">
        Informe seu nickname da FACEIT para o resultado dos palpites sair sozinho no CS2. Só valem
        partidas jogadas na FACEIT; o resultado sai alguns minutos depois que a partida acaba.
      </p>
      {view.linked && (
        <p className="break-words rounded-lg bg-fg/5 px-4 py-3 text-ds-sm text-normal">
          Conta vinculada: <span className="font-semibold text-strong">{view.nickname}</span>{' '}
          (FACEIT)
        </p>
      )}
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <Input
          label="Nickname da FACEIT"
          value={nickname}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => setNickname(e.target.value)}
        />
        {error && (
          <p role="alert" className="text-ds-sm text-danger">
            {error}
          </p>
        )}
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          {view.linked && (
            <Button type="button" variant="ghost" disabled={busy} onClick={onUnlink}>
              Desvincular
            </Button>
          )}
          <Button type="submit" loading={busy}>
            Salvar
          </Button>
        </div>
      </form>
    </section>
  )
}

/** A conta de CS2 em "Contas de jogo". Some sem a chave da FACEIT no servidor. */
function CS2ContaSection(): React.JSX.Element | null {
  const view = useCS2Store((s) => s.view)
  const busy = useCS2Store((s) => s.busy)
  const error = useCS2Store((s) => s.error)

  // Ao abrir a seção, a conta vem fresca.
  useEffect(() => void useCS2Store.getState().load(), [])

  if (!view?.enabled) return null
  return (
    <CS2ContaPanel
      // Vinculou ou desvinculou: o formulário recomeça com o que o servidor guardou.
      key={`${view.linked}:${view.nickname}`}
      view={view}
      busy={busy}
      error={error}
      onSave={(nickname) => void useCS2Store.getState().save(nickname)}
      onUnlink={() => void useCS2Store.getState().unlink()}
    />
  )
}

export default CS2ContaSection
