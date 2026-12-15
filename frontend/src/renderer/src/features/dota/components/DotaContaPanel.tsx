import { useEffect, useState, type FormEvent } from 'react'
import Button from '../../../shared/ui/Button'
import Input from '../../../shared/ui/Input'
import SectionHeader from '../../../shared/ui/SectionHeader'
import type { DotaAccountView } from '../api/dota'
import { useDotaStore } from '../store/dotaStore'

interface PanelProps {
  view: DotaAccountView
  busy: boolean
  error: string | null
  onSave: (id: string) => void
  onUnlink: () => void
}

/** Friend ID ou SteamID64, salvar e desvincular, e o aviso dos dados públicos (sem store). */
export function DotaContaPanel({
  view,
  busy,
  error,
  onSave,
  onUnlink
}: PanelProps): React.JSX.Element {
  const [id, setId] = useState(view.linked ? String(view.account_id) : '')

  const submit = (e: FormEvent): void => {
    e.preventDefault()
    onSave(id)
  }

  return (
    <section className="flex flex-col gap-4">
      <SectionHeader as="h3">Dota 2</SectionHeader>
      <p className="text-ds-sm text-secondary">
        Informe seu Friend ID do Dota (ou o SteamID64) para o resultado dos palpites sair sozinho no
        Dota 2. O resultado vem da OpenDota alguns minutos depois que a partida acaba.
      </p>
      <p className="text-ds-xs text-muted">
        No Dota 2, ligue “Expor dados públicos de partida” nas configurações do jogo. Sem isso, suas
        partidas não aparecem e o palpite é cancelado (os pontos voltam).
      </p>
      {view.linked && (
        <p className="break-words rounded-lg bg-fg/5 px-4 py-3 text-ds-sm text-normal">
          Conta vinculada: <span className="font-semibold text-strong">{view.name}</span> (ID{' '}
          {view.account_id})
        </p>
      )}
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <Input
          label="Friend ID ou SteamID64"
          value={id}
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => setId(e.target.value)}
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

/** A conta do Dota 2 em "Contas de jogo". Some com a OpenDota desligada no servidor. */
function DotaContaSection(): React.JSX.Element | null {
  const view = useDotaStore((s) => s.view)
  const busy = useDotaStore((s) => s.busy)
  const error = useDotaStore((s) => s.error)

  // Ao abrir a seção, a conta vem fresca.
  useEffect(() => void useDotaStore.getState().load(), [])

  if (!view?.enabled) return null
  return (
    <DotaContaPanel
      // Vinculou ou desvinculou: o formulário recomeça com o que o servidor guardou.
      key={`${view.linked}:${view.account_id}`}
      view={view}
      busy={busy}
      error={error}
      onSave={(id) => void useDotaStore.getState().save(id)}
      onUnlink={() => void useDotaStore.getState().unlink()}
    />
  )
}

export default DotaContaSection
