import CodeBlock from '../../bots/components/CodeBlock'
import CopyField from '../../bots/components/CopyField'
import Fold from '../../bots/components/Fold'
import type { Webhook } from '../api/webhooks'
import { curlExample, webhookUrl, webhookUrlHidden } from '../lib/webhookView'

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
      <Fold title="Avisos do GitHub">
        <div className="flex flex-col gap-3 text-ds-sm text-muted">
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
      </Fold>
      <Fold title="Pelo terminal ou por um programa">
        <CodeBlock title="curl" code={curlExample(url)} shown={curlExample(hidden)} />
      </Fold>
      <Fold title="Outros serviços">
        <p className="text-ds-sm text-muted">
          O formato é o mesmo do Discord. Onde o serviço pedir um webhook do Discord, cole o endereço deste aqui:
          Grafana, Uptime Kuma, Sentry, Home Assistant e muitos outros funcionam assim.
        </p>
      </Fold>
    </div>
  )
}
