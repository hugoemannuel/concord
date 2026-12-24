import { useState } from 'react'
import { copyText } from '../../../../shared/lib/clipboard'
import Button from '../../../../shared/ui/Button'
import { CopyIcon } from '../../../../shared/ui/icons'
import SectionHeader from '../../../../shared/ui/SectionHeader'
import { AI_SITES, buildAiEditPrompt, buildAiPrompt, type AiSite } from '../../lib/ai/prompt'
import { parsePluginSource, type PluginSourceCode } from '../../lib/ai/source'

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <li className="flex gap-3">
      <span
        aria-hidden="true"
        className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand text-ds-xs font-semibold text-white"
      >
        {n}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="text-ds-sm font-medium text-strong">{title}</p>
        {children}
      </div>
    </li>
  )
}

interface CreateWithAiProps {
  request: string
  onRequest: (text: string) => void
  /** O código que a IA devolveu, já lido. */
  onSource: (source: PluginSourceCode) => void
  /** Mudar um plugin que já existe: o texto leva o código de hoje. */
  current?: string
}

/** Criar (ou mudar) com IA: a pessoa pede, copia o texto pronto e cola a resposta. */
export default function CreateWithAi({ request, onRequest, onSource, current }: CreateWithAiProps): React.JSX.Element {
  const [answer, setAnswer] = useState('')
  const [unreadable, setUnreadable] = useState(false)

  const copy = (): Promise<boolean> => copyText(current ? buildAiEditPrompt(request, current) : buildAiPrompt(request))
  const copyAndOpen = async (site: AiSite): Promise<void> => {
    if (await copy()) window.open(site.url, '_blank', 'noopener')
  }
  const read = (text: string): void => {
    setAnswer(text)
    const source = parsePluginSource(text)
    setUnreadable(!source && text.trim() !== '')
    if (source) onSource(source)
  }

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-brand/40 bg-brand/5 p-4 sm:p-5">
      <SectionHeader as="h2">{current ? 'Mudar com IA' : 'Criar com IA'}</SectionHeader>
      <ol className="flex flex-col gap-5">
        <Step n={1} title={current ? 'Diga o que quer mudar' : 'Diga o que o plugin deve fazer'}>
          <textarea
            value={request}
            onChange={(e) => onRequest(e.target.value)}
            rows={3}
            aria-label={current ? 'O que mudar' : 'O que o plugin deve fazer'}
            placeholder={
              current
                ? 'Ex.: deixe escolher a cor do time.'
                : 'Ex.: um bolão da rodada em que cada um dá o palpite e o placar soma os pontos.'
            }
            className="glass-input resize-y"
          />
        </Step>
        <Step n={2} title="Copie o texto pronto e cole na sua IA">
          <div className="flex flex-wrap gap-2">
            {AI_SITES.map((site) => (
              <Button key={site.id} onClick={() => void copyAndOpen(site)}>
                Copiar e abrir o {site.name}
              </Button>
            ))}
            <Button variant="ghost" icon={CopyIcon} onClick={() => void copy()}>
              Só copiar
            </Button>
          </div>
          <p className="text-ds-xs text-muted">
            O texto leva o seu pedido e tudo que a IA precisa saber sobre a Salinha. Serve em qualquer IA.
          </p>
        </Step>
        <Step n={3} title="Cole aqui a resposta da IA">
          <textarea
            value={answer}
            onChange={(e) => read(e.target.value)}
            rows={3}
            spellCheck={false}
            aria-label="Resposta da IA"
            aria-invalid={unreadable || undefined}
            aria-describedby={unreadable ? 'plugin-ia-erro' : undefined}
            placeholder="A resposta inteira, do jeito que veio."
            className="glass-input resize-y font-mono"
          />
          {unreadable && (
            <p id="plugin-ia-erro" role="alert" className="text-ds-xs text-danger">
              Não achei o código do plugin nessa resposta. Copie a resposta inteira da IA e cole de novo.
            </p>
          )}
        </Step>
      </ol>
    </section>
  )
}
