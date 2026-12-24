import CodeBlock from '../../bots/components/CodeBlock'
import CopyField from '../../bots/components/CopyField'
import type { Webhook } from '../api/webhooks'
import { curlExample, webhookUrl, webhookUrlHidden } from '../lib/webhookView'

const SUMMARY =
  'focus-ring flex min-h-10 cursor-pointer items-center rounded text-ds-sm font-medium text-strong hover:underline'

/** Exemplos prontos com o endereço deste webhook: GitHub, curl e outros serviços. */
export default function WebhookExamples({
  webhook,
  origin
}: {
  webhook: Webhook
  origin: string
}): React.JSX.Element {
  const url = webhookUrl(webhook, origin)
  const hidden = webhookUrlHidden(webhook, origin)
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <details className="min-w-0">
        <summary className={SUMMARY}>Avisos do GitHub</summary>
        <div className="flex flex-col gap-3 pb-3 text-ds-sm text-muted">
          <ol className="list-decimal space-y-1 pl-5">
            <li>
              No repositório, abra <b className="text-normal">Settings</b>, <b className="text-normal">Webhooks</b> e{' '}
              <b className="text-normal">Add webhook</b>.
            </li>
            <li>
              Em <b className="text-normal">Payload URL</b>, cole este endereço (ele termina em /github):
            </li>
          </ol>
          <CopyField label="Endereço para o GitHub" value={`${url}/github`} shown={`${hidden}/github`} />
          <ol start={3} className="list-decimal space-y-1 pl-5">
            <li>
              Em <b className="text-normal">Content type</b>, escolha <b className="text-normal">application/json</b>.
            </li>
            <li>Escolha os eventos e salve. Push, pull request, issue, comentário e release chegam no canal.</li>
          </ol>
        </div>
      </details>
      <details className="min-w-0">
        <summary className={SUMMARY}>Pelo terminal ou por um programa</summary>
        <div className="pb-3">
          <CodeBlock title="curl" code={curlExample(url)} shown={curlExample(hidden)} />
        </div>
      </details>
      <details className="min-w-0">
        <summary className={SUMMARY}>Outros serviços</summary>
        <p className="pb-3 text-ds-sm text-muted">
          O formato é o mesmo do Discord. Onde o serviço pedir um webhook do Discord, cole o endereço deste aqui:
          Grafana, Uptime Kuma, Sentry, Home Assistant e muitos outros funcionam assim.
        </p>
      </details>
    </div>
  )
}
