import { useId, type ReactNode } from 'react'
import Button from '../../../shared/ui/Button'
import Input from '../../../shared/ui/Input'
import { useGameSuggestion } from '../hooks/useGameSuggestion'
import { canSendGame, MAX_GAME, type SuggestionStatus } from '../lib/gameSuggestion'

interface ViewProps {
  id: string
  text: string
  status: SuggestionStatus
  error: string | null
  onChange(text: string): void
  onSubmit(): void
  /** Botões ao lado do Enviar (ex.: Ver servidores e Fechar no anúncio); sempre type="button". */
  actions?: ReactNode
}

const THANKS = 'Valeu! Sua sugestão chegou para o time.'

/**
 * Pergunta, campo e Enviar. É um formulário: o Enter no campo envia (o Enviar é
 * o único submit) e nunca aciona outro botão, como o Fechar do anúncio.
 */
export function GameSuggestionBoxView({ id, text, status, error, onChange, onSubmit, actions }: ViewProps): React.JSX.Element {
  const message = error ?? (status === 'sent' ? THANKS : '')
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit()
      }}
    >
      <label htmlFor={id} className="text-ds-sm font-semibold text-strong">
        Qual jogo você quer ver por aqui?
      </label>
      <Input
        id={id}
        value={text}
        onChange={(e) => onChange(e.target.value)}
        maxLength={MAX_GAME}
        placeholder="Ex.: Valheim, Project Zomboid…"
        autoComplete="off"
        enterKeyHint="send"
        // Enviando: o que mudasse agora sumiria quando o campo limpa na resposta.
        readOnly={status === 'sending'}
      />
      <p role="status" className={`text-ds-sm empty:hidden ${error ? 'text-danger' : 'text-success'}`}>
        {message}
      </p>
      <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {actions}
        <Button type="submit" className="w-full sm:w-auto" loading={status === 'sending'} disabled={!canSendGame(text, status)}>
          Enviar sugestão
        </Button>
      </div>
    </form>
  )
}

/** Caixa de sugestão de jogo (no anúncio e no fim da tela dos servidores). */
function GameSuggestionBox({ actions }: { actions?: ReactNode }): React.JSX.Element {
  const id = useId()
  const suggestion = useGameSuggestion()
  return (
    <GameSuggestionBoxView
      id={id}
      text={suggestion.text}
      status={suggestion.status}
      error={suggestion.error}
      onChange={suggestion.change}
      onSubmit={() => void suggestion.submit()}
      actions={actions}
    />
  )
}

export default GameSuggestionBox
