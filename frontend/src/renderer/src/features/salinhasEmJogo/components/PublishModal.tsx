import { useId } from 'react'
import Button from '../../../shared/ui/Button'
import Input from '../../../shared/ui/Input'
import Modal from '../../../shared/ui/Modal'
import type { Server } from '../../servers/api/servers'
import type { MatchView } from '../api/salinhas'
import { usePublishForm } from '../hooks/usePublishForm'
import {
  MAX_GAME,
  MAX_NOTE,
  SIZE_LIMITS,
  maxFilled,
  withAudience,
  withKind,
  withSize
} from '../lib/publishForm'
import KindPicker from './KindPicker'
import Stepper from './Stepper'

const LABEL = 'text-ds-xs font-semibold uppercase tracking-wide text-secondary'

/** Publicar vagas ou lançar desafio (canvas, tela 2). */
function PublishModal({
  servers,
  onClose,
  onPublished
}: {
  /** Os servidores em que a pessoa pode publicar. */
  servers: Server[]
  onClose: () => void
  onPublished: (match: MatchView) => void
}): React.JSX.Element {
  const form = usePublishForm(servers[0]?.id ?? '')
  const { draft, set } = form
  const ids = {
    server: useId(),
    audience: useId(),
    channel: useId(),
    post: useId(),
    date: useId(),
    time: useId()
  }
  const send = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    const match = await form.submit()
    if (match) onPublished(match)
  }
  return (
    <Modal open title="Publicar em Salinhas em Jogo" onClose={onClose}>
      <form className="flex flex-col gap-4" onSubmit={(e) => void send(e)} noValidate>
        <label htmlFor={ids.audience} className="flex flex-col gap-1.5">
          <span className={LABEL}>Alcance da partida</span>
          <select
            id={ids.audience}
            className="glass-input"
            value={draft.audience}
            onChange={(e) =>
              set(withAudience(draft, e.currentTarget.value === 'server' ? 'server' : 'network'))
            }
          >
            <option value="network">Servidores participantes</option>
            <option value="server">Só este servidor</option>
          </select>
        </label>
        <KindPicker value={draft.kind} onChange={(kind) => set(withKind(draft, kind))} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {servers.length > 1 && (
            <label htmlFor={ids.server} className="flex flex-col gap-1.5 sm:col-span-2">
              <span className={LABEL}>Servidor</span>
              <select
                id={ids.server}
                className="glass-input"
                value={draft.serverId}
                onChange={(e) =>
                  set({ ...draft, serverId: e.target.value, channelId: '', postChannelId: '' })
                }
              >
                {servers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label htmlFor={ids.channel} className="flex flex-col gap-1.5">
            <span className={LABEL}>Call da partida</span>
            <select
              id={ids.channel}
              className="glass-input"
              value={draft.channelId}
              onChange={(e) => set({ ...draft, channelId: e.target.value })}
            >
              {form.voiceChannels.length === 0 && <option value="">Nenhuma call</option>}
              {form.voiceChannels.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label htmlFor={ids.post} className="flex flex-col gap-1.5">
            <span className={LABEL}>Avisar o time em</span>
            <select
              id={ids.post}
              className="glass-input"
              value={draft.postChannelId}
              onChange={(e) => set({ ...draft, postChannelId: e.target.value })}
            >
              {form.textChannels.length === 0 && <option value="">Nenhum canal de texto</option>}
              {form.textChannels.map((c) => (
                <option key={c.id} value={c.id}>
                  # {c.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="-mt-2 text-ds-xs text-muted">
          {draft.audience === 'server'
            ? 'A partida aparece só neste servidor, sem marcar @all. Quem quiser pode entrar no time pelo cartão.'
            : 'O Salinha Bot posta a partida nesse canal marcando @all, e o time confirma ali.'}
        </p>
        <Input
          label="Jogo"
          name="game"
          autoComplete="off"
          value={draft.game}
          maxLength={MAX_GAME}
          placeholder="Valorant, CS2, LoL…"
          onChange={(e) => set({ ...draft, game: e.target.value })}
        />
        <div className="grid grid-cols-2 gap-3">
          <label htmlFor={ids.date} className="flex flex-col gap-1.5">
            <span className={LABEL}>Dia</span>
            <input
              id={ids.date}
              type="date"
              className="glass-input"
              value={draft.date}
              onChange={(e) => set({ ...draft, date: e.target.value })}
            />
          </label>
          <label htmlFor={ids.time} className="flex flex-col gap-1.5">
            <span className={LABEL}>Horário</span>
            <input
              id={ids.time}
              type="time"
              className="glass-input"
              value={draft.time}
              onChange={(e) => set({ ...draft, time: e.target.value })}
            />
          </label>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-3">
          <div className="flex flex-col gap-1.5">
            <span className={LABEL}>
              {draft.kind === 'vagas' ? 'Tamanho do time' : 'Jogadores por lado'}
            </span>
            <Stepper
              label="Tamanho"
              value={draft.teamSize}
              {...SIZE_LIMITS[draft.kind]}
              onChange={(n) => set(withSize(draft, n))}
            />
          </div>
          {draft.kind === 'vagas' && (
            <div className="flex flex-col gap-1.5">
              <span className={LABEL}>Já temos</span>
              <Stepper
                label="Já temos"
                value={draft.filled}
                min={0}
                max={maxFilled(draft)}
                onChange={(n) => set({ ...draft, filled: n })}
              />
            </div>
          )}
        </div>
        <p className="text-ds-sm text-secondary">
          {draft.kind === 'vagas'
            ? `Você e quem já está na call contam como vagas preenchidas. Sobram ${draft.teamSize - 1 - draft.filled} para ${draft.audience === 'server' ? 'pessoas deste servidor' : 'outros servidores'}.`
            : 'O primeiro servidor parceiro que aceitar vira o adversário. Depois, cada jogador dos dois times confirma presença.'}
        </p>
        <Input
          label="Recado (opcional)"
          name="note"
          autoComplete="off"
          value={draft.note}
          maxLength={MAX_NOTE}
          placeholder="Rank, função, se precisa de microfone…"
          onChange={(e) => set({ ...draft, note: e.target.value })}
        />
        {form.error && (
          <p role="alert" className="text-ds-sm text-danger">
            {form.error}
          </p>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" size="lg" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" variant="contrast" size="lg" loading={form.sending}>
            {draft.kind === 'vagas' ? 'Publicar vagas' : 'Lançar desafio'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export default PublishModal
