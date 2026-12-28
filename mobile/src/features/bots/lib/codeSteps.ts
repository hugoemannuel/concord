// Cópia do desktop (frontend/src/renderer/src/features/bots/lib/codeSteps.ts): mantenha os dois iguais.
// O caminho "com código" do começo rápido: o que copiar em cada passo. O SDK é
// o site/dev/salinha.js; mudou lá, mude aqui e no ai/botPrompt.

export const RUN_COMMAND = 'node --env-file=.env bot.mjs'

const NO_TOKEN = 'cole-o-token-aqui'

/** O arquivo .env: o token fica só nele, fora do código. */
export function envFile(token: string | null, url: string): string {
  return `SALINHA_TOKEN=${token ?? NO_TOKEN}\nSALINHA_URL=${url}\n`
}

/** Para mostrar na tela: quem copia leva o token inteiro. */
export function hideToken(text: string, token: string | null): string {
  // design-allow: máscara do segredo, não é ícone
  return token ? text.replaceAll(token, `${token.slice(0, 3)}••••••••`) : text
}

export function sampleCode(botName: string): string {
  return `// ${botName.replace(/\s+/g, ' ')}
import { Bot } from './salinha.js'

const bot = new Bot({ token: process.env.SALINHA_TOKEN, url: process.env.SALINHA_URL })

// Escreva /ola num canal do servidor e ele responde.
bot.command('ola', 'Diz oi', (i) => i.reply(\`Oi, \${i.user.display_name}!\`))

bot.start()
`
}

/** O próximo passo depois que o bot liga: usar o comando ou, antes, pô-lo no servidor. */
export function onlineHint(target: { name: string; installed: boolean } | null): string {
  if (target?.installed) return `Escreva /ola num canal de ${target.name}.`
  return 'Agora adicione o bot a um servidor, no começo desta página, e escreva /ola num canal dele.'
}
