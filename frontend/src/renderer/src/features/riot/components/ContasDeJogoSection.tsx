import { useEffect, useId, useState, type FormEvent } from 'react'
import Button from '../../../shared/ui/Button'
import Input from '../../../shared/ui/Input'
import SectionHeader from '../../../shared/ui/SectionHeader'
import type { RiotAccountView } from '../api/riot'
import { DEFAULT_PLATFORM, platformLabel } from '../lib/riot'
import { useRiotStore } from '../store/riotStore'

/** Texto que a Riot exige em produto que usa a API dela. */
export const RIOT_NOTICE =
  'A Salinha não é endossada pela Riot Games e não reflete as opiniões da Riot Games nem de ninguém oficialmente envolvido na produção ou no gerenciamento das propriedades da Riot Games. Riot Games e todas as propriedades associadas são marcas comerciais ou marcas registradas da Riot Games, Inc.'

interface PanelProps {
  view: RiotAccountView
  busy: boolean
  error: string | null
  onSave: (riotId: string, platform: string) => void
  onUnlink: () => void
}

/** Riot ID, região, salvar e desvincular, e o aviso legal da Riot (sem store). */
export function ContasDeJogoPanel({
  view,
  busy,
  error,
  onSave,
  onUnlink
}: PanelProps): React.JSX.Element {
  const [riotId, setRiotId] = useState(view.riot_id)
  const [platform, setPlatform] = useState(view.platform || DEFAULT_PLATFORM)
  const regionId = useId()

  const submit = (e: FormEvent): void => {
    e.preventDefault()
    onSave(riotId, platform)
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-4">
        <SectionHeader as="h3">League of Legends</SectionHeader>
        <p className="text-ds-sm text-secondary">
          Informe seu Riot ID para o resultado dos palpites sair sozinho no League of Legends.
        </p>
        {view.linked && (
          <p className="break-words rounded-lg bg-fg/5 px-4 py-3 text-ds-sm text-normal">
            Conta vinculada: <span className="font-semibold text-strong">{view.riot_id}</span> (
            {platformLabel(view.platform)})
          </p>
        )}
        <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
          <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
            <Input
              label="Riot ID (nome#tag)"
              value={riotId}
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => setRiotId(e.target.value)}
            />
            <div className="flex min-w-0 flex-col gap-1.5">
              <label htmlFor={regionId} className="text-ds-sm font-medium text-secondary">
                Região
              </label>
              <select
                id={regionId}
                className="glass-input min-h-10"
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
              >
                {view.platforms.map((p) => (
                  <option key={p} value={p} className="bg-floating">
                    {platformLabel(p)}
                  </option>
                ))}
              </select>
            </div>
          </div>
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
      <p className="text-ds-xs text-muted">{RIOT_NOTICE}</p>
    </div>
  )
}

/** Configurações → Contas de jogo. Some quando o servidor não tem chave da Riot. */
function ContasDeJogoSection(): React.JSX.Element | null {
  const view = useRiotStore((s) => s.view)
  const busy = useRiotStore((s) => s.busy)
  const error = useRiotStore((s) => s.error)

  // Ao abrir a seção, a conta vem fresca.
  useEffect(() => void useRiotStore.getState().load(), [])

  if (!view?.enabled) return null
  return (
    <ContasDeJogoPanel
      // Vinculou ou desvinculou: o formulário recomeça com o que o servidor guardou.
      key={`${view.linked}:${view.riot_id}:${view.platform}`}
      view={view}
      busy={busy}
      error={error}
      onSave={(id, platform) => void useRiotStore.getState().save(id, platform)}
      onUnlink={() => void useRiotStore.getState().unlink()}
    />
  )
}

export default ContasDeJogoSection
