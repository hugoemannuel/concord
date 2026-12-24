import { useState } from 'react'
import Button from '../../../shared/ui/Button'
import { AlertCircleIcon, CheckIcon, MinusIcon, PlayIcon } from '../../../shared/ui/icons'
import { tryRule, type BotRule, type TryResult } from '../api/rules'
import type { BotPlace } from '../hooks/useBotPlace'
import { actionLabel, isAnswer } from '../lib/catalog'
import { saveErrorText } from '../lib/problems'
import PlaceSelect from './fields/PlaceSelect'

const MARK = {
  ok: { icon: CheckIcon, color: 'text-success', text: 'Funcionou.' },
  failed: { icon: AlertCircleIcon, color: 'text-danger', text: 'Não deu certo.' },
  skipped: { icon: MinusIcon, color: 'text-muted', text: 'Ficou de fora do teste.' }
}

function Results({ results }: { results: TryResult[] }): React.JSX.Element {
  return (
    <ul className="flex flex-col gap-1.5">
      {results.map((r, i) => {
        const { icon: Icon, color, text } = MARK[r.status]
        return (
          <li key={i} className="flex min-w-0 items-start gap-2 text-ds-sm text-normal">
            <Icon size={16} className={`mt-0.5 shrink-0 ${color}`} />
            <span className="min-w-0">
              <span className="font-medium text-strong">{actionLabel(r.action)}:</span> {r.detail || text}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

/** "Testar agora": o bot faz de verdade, como se a pessoa tivesse disparado a regra. */
export default function TryPanel({
  botId,
  rule,
  place
}: {
  botId: string
  rule: BotRule
  place: BotPlace
}): React.JSX.Element {
  const { places, installed } = place
  const [channelId, setChannelId] = useState<string | null>(null)
  const [state, setState] = useState<{ busy: boolean; results?: TryResult[]; error?: string }>({ busy: false })
  const answers = rule.actions.some((a) => isAnswer(a.type))
  const channel = channelId ?? rule.conditions.channel_ids[0] ?? places?.channels[0]?.id ?? ''

  if (!installed || !places) {
    return <p className="text-ds-sm text-muted">Adicione o bot a um servidor, lá em cima, para poder testar.</p>
  }
  const run = async (): Promise<void> => {
    setState({ busy: true })
    try {
      setState({ busy: false, results: await tryRule(botId, rule, places.serverId, answers ? channel : '') })
    } catch (err) {
      setState({ busy: false, error: saveErrorText(err) })
    }
  }
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <p className="text-ds-sm text-muted">
        O bot faz de verdade em {places.serverName}, como se você tivesse disparado a regra. Quem está no canal vê.
      </p>
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end">
        {answers && (
          <div className="min-w-0 flex-1">
            <PlaceSelect label="A resposta do teste sai em" kind="channel" options={places.channels} value={channel} onChange={setChannelId} />
          </div>
        )}
        <Button variant="secondary" icon={PlayIcon} loading={state.busy} className="shrink-0 self-start sm:min-h-11 sm:self-end" onClick={() => void run()}>
          Testar agora
        </Button>
      </div>
      <div role="status">
        {state.results && <Results results={state.results} />}
        {state.error && <p className="text-ds-sm text-danger">{state.error}</p>}
      </div>
    </div>
  )
}
