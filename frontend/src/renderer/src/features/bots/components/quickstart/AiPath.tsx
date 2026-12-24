import { useState } from 'react'
import { copyText } from '../../../../shared/lib/clipboard'
import Button from '../../../../shared/ui/Button'
import { CopyIcon } from '../../../../shared/ui/icons'
import { ChipGroup } from '../../../settings/components/profile/controls'
import { useLoad } from '../../hooks/useLoad'
import { usePromptServer } from '../../hooks/usePromptServer'
import { getRulesSchema } from '../../../botRules/api/rules'
import { AI_SITES, type AiSite } from '../../lib/ai/aiSites'
import { buildBotPrompt, type BotPromptFormat } from '../../lib/ai/botPrompt'
import { apiOrigin, LLMS_URL } from '../../lib/devLinks'
import type { PathId, PathProps } from './paths'
import Step from './Step'

const FORMATS: { id: BotPromptFormat; label: string }[] = [
  { id: 'regras', label: 'Regras prontas (sem programa)' },
  { id: 'codigo', label: 'Um programa em código' }
]

const FORMAT_HINT: Record<BotPromptFormat, string> = {
  regras: 'Quem roda é a Salinha: o bot fica ligado sempre, sem nada no seu computador. Serve para a maioria.',
  codigo: 'Para o que as regras não fazem. O programa roda no seu computador ou num servidor seu.'
}

/** O que fazer com a resposta, conforme o que foi pedido. */
function AfterStep({ format, onPath }: { format: BotPromptFormat; onPath: (path: PathId) => void }): React.JSX.Element {
  if (format === 'regras') {
    return (
      <Step n={3} title="Cole a resposta nas regras do bot">
        <p className="text-ds-sm text-muted">
          Abra as regras, toque em Colar da IA e cole a resposta inteira. Antes de salvar, você vê em frases o que vai mudar.
        </p>
        <Button variant="secondary" className="self-start" onClick={() => onPath('regras')}>
          Abrir as regras
        </Button>
      </Step>
    )
  }
  return (
    <Step n={3} title="Ligue o programa">
      <p className="text-ds-sm text-muted">
        Salve a resposta como <code className="font-mono text-normal">bot.mjs</code> e siga os passos de Com código. O
        token vai só no arquivo <code className="font-mono text-normal">.env</code>, nunca na conversa com a IA.
      </p>
      <Button variant="secondary" className="self-start" onClick={() => onPath('codigo')}>
        Ver os passos
      </Button>
    </Step>
  )
}

/** Com IA: a pessoa pede, copia o texto pronto e cola na IA dela. */
export default function AiPath({ bot, target, request, onRequest, onPath }: PathProps): React.JSX.Element {
  const [format, setFormat] = useState<BotPromptFormat>('regras')
  const server = usePromptServer(target?.id ?? null)
  const { data: schema } = useLoad('esquema', getRulesSchema)
  const prompt = buildBotPrompt({ bot, request, format, server, schema, apiUrl: apiOrigin(), llmsUrl: LLMS_URL })
  const copyAndOpen = async (site: AiSite): Promise<void> => {
    if (await copyText(prompt)) window.open(site.url, '_blank', 'noopener')
  }

  return (
    <ol className="flex flex-col gap-5">
      <Step n={1} title="Diga o que o bot deve fazer">
        <textarea
          value={request}
          onChange={(e) => onRequest(e.target.value)}
          rows={4}
          aria-label="O que o bot deve fazer"
          placeholder="ex.: dê boas-vindas em #geral, responda /regras com as regras e lembre do futebol toda quinta às 18h."
          className="glass-input resize-y"
        />
        <ChipGroup
          label="O que a IA devolve"
          options={FORMATS}
          value={format}
          onPick={(id) => setFormat(id as BotPromptFormat)}
          className="sm:grid-cols-2"
        />
        <p className="text-ds-xs text-muted">{FORMAT_HINT[format]}</p>
      </Step>
      <Step n={2} title="Copie o texto pronto e cole na sua IA">
        <div className="flex flex-wrap gap-2">
          {AI_SITES.map((site) => (
            <Button key={site.id} onClick={() => void copyAndOpen(site)}>
              Copiar e abrir o {site.name}
            </Button>
          ))}
          <Button variant="ghost" icon={CopyIcon} onClick={() => void copyText(prompt)}>
            Só copiar
          </Button>
        </div>
        <p className="text-ds-xs text-muted">
          O texto leva o seu pedido, o nome do bot e o que a IA precisa saber sobre a Salinha
          {server && `, com os nomes dos canais abertos e dos cargos de ${server.name}`}. O token não vai. Serve em
          qualquer IA.
        </p>
        <details className="min-w-0 text-ds-xs">
          <summary className="focus-ring min-h-10 cursor-pointer content-center rounded text-link hover:underline">
            Ver o texto
          </summary>
          <pre
            tabIndex={0}
            aria-label="Texto para a IA"
            className="focus-ring-inset max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-input p-3 font-mono text-normal"
          >
            {prompt}
          </pre>
        </details>
      </Step>
      <AfterStep format={format} onPath={onPath} />
    </ol>
  )
}
