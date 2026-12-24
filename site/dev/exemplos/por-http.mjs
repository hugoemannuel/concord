// Um bot sem conexão aberta: a Salinha chama o seu endereço a cada comando ou botão. Serve para hospedagem
// que dorme (Cloudflare Workers, Vercel, Lambda...) ou para quem já tem um site.
//
// 1. Ponha este servidor num endereço https e diga a chave pública do bot (Configurações → Bots e API →
//    o seu bot → Avançado) em SALINHA_PUBLIC_KEY.
// 2. Na mesma tela, salve o endereço das interações. A Salinha manda dois testes na hora: o certo espera
//    {"type":"pong"}, e o de assinatura errada precisa receber 401.
// 3. Registre os comandos uma vez: PUT /api/bots/@me/commands, com o token do bot.
import { createServer } from 'node:http'

const { SALINHA_PUBLIC_KEY, PORT = '8787' } = process.env
const key = await crypto.subtle.importKey('raw', Buffer.from(SALINHA_PUBLIC_KEY, 'hex'), 'Ed25519', false, ['verify'])

/** Só a Salinha sabe assinar: sem esta conferência, qualquer um mandaria pedidos falsos ao seu bot. */
function signed(headers, body) {
  const signature = Buffer.from(String(headers['x-signature-ed25519'] ?? ''), 'hex')
  const text = Buffer.concat([Buffer.from(String(headers['x-signature-timestamp'] ?? '')), body])
  return crypto.subtle.verify('Ed25519', key, signature, text)
}

/** A resposta tem de sair em até 3 segundos. */
function answer(event) {
  if (event.type === 'ping') return { type: 'pong' }
  if (event.type === 'command') return { type: 'reply', data: { content: `Oi, ${event.user.display_name}!` } }
  return { type: 'defer_update' }
}

createServer(async (request, response) => {
  // O corpo cru: a assinatura vale para estes bytes, não para o JSON refeito.
  const body = Buffer.concat(await request.toArray())
  if (!(await signed(request.headers, body))) return response.writeHead(401).end()
  response.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(answer(JSON.parse(body))))
}).listen(Number(PORT), () => console.log(`Ouvindo na porta ${PORT}`))
