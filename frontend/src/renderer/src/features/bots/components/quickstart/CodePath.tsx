import { apiOrigin, DEV_DOCS_URL, SDK_URL } from '../../lib/devLinks'
import { envFile, hideToken, RUN_COMMAND, sampleCode } from '../../lib/codeSteps'
import { useMyBotsStore } from '../../store/myBotsStore'
import CodeBlock from '../CodeBlock'
import BotOnlineSign from './BotOnlineSign'
import type { PathProps } from './paths'
import Step from './Step'

const LINK = 'text-link hover:underline'

/** Com código: três passos com o SDK e o sinal de que o bot ligou. */
export default function CodePath({ bot, target }: PathProps): React.JSX.Element {
  const token = useMyBotsStore((s) => s.tokens[bot.id]) ?? null
  const env = envFile(token, apiOrigin())
  const where = target ? `Escreva /ola num canal de ${target.name}.` : 'Escreva /ola num canal em que ele está.'
  return (
    <div className="flex flex-col gap-5">
      <ol className="flex flex-col gap-5">
        <Step n={1} title="Crie uma pasta e baixe o SDK nela">
          <p className="text-ds-sm text-muted">
            É um arquivo só:{' '}
            <a href={SDK_URL} download="salinha.js" target="_blank" rel="noopener noreferrer" className={LINK}>
              salinha.js
            </a>
            . Precisa do{' '}
            <a href="https://nodejs.org/pt" target="_blank" rel="noopener noreferrer" className={LINK}>
              Node 22 ou mais novo
            </a>
            , sem instalar mais nada.
          </p>
        </Step>
        <Step n={2} title="Salve estes dois arquivos na mesma pasta">
          <CodeBlock title="bot.mjs" code={sampleCode(bot.name)} />
          <CodeBlock title=".env" code={env} shown={hideToken(env, token)} />
          <p className="text-ds-xs text-muted">
            {token
              ? 'O token já vai no texto copiado. Não mande o arquivo .env para ninguém.'
              : 'Troque cole-o-token-aqui pelo token do bot. Não tem mais? Gere outro na aba Avançado.'}
          </p>
        </Step>
        <Step n={3} title="Ligue o bot">
          <CodeBlock title="Terminal, dentro da pasta" code={RUN_COMMAND} />
        </Step>
      </ol>
      <BotOnlineSign botId={bot.id} hint={where} />
      <p className="text-ds-sm text-muted">
        Botões, listas, formulários e eventos estão na{' '}
        <a href={DEV_DOCS_URL} target="_blank" rel="noopener noreferrer" className={LINK}>
          documentação
        </a>
        .
      </p>
    </div>
  )
}
