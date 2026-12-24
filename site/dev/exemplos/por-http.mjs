// Um bot sem conexão aberta: a Salinha chama o seu endereço a cada comando ou botão. É um servidor Node, para
// quem já tem uma máquina na internet. Em hospedagem de funções (Workers, Lambda...), leve signed() e answer().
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
  // Um pedido de mais de 5 minutos atrás pode ser um antigo, repetido por outra pessoa.
  if (Math.abs(Date.now() / 1000 - Number(headers['x-signature-timestamp'])) > 300) return false
  const text = Buffer.concat([Buffer.from(String(headers['x-signature-timestamp'] ?? '')), body])
  return crypto.subtle.verify('Ed25519', key, signature, text)
}

/** A resposta tem de sair em até 3 segundos. */
function answer(event) {
  if (event.type === 'ping') return { type: 'pong' }
  if (event.type === 'command') return { type: 'reply', data: { content: `Oi, ${event.user.display_name}!` } }
  return { type: 'defer_update' }
}

const LIMIT = 1024 * 1024

/** O corpo cru: a assinatura vale para estes bytes, não para o JSON refeito. */
async function read(request) {
  const parts = []
  let size = 0
  for await (const part of request) {
    size += part.length
    if (size > LIMIT) throw new Error('corpo grande demais')
    parts.push(part)
  }
  return Buffer.concat(parts)
}

createServer(async (request, response) => {
  try {
    const body = await read(request)
    if (!(await signed(request.headers, body))) return response.writeHead(401).end()
    response.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(answer(JSON.parse(body))))
  } catch {
    // Conexão cortada no meio, corpo grande demais ou que não é JSON: não é a Salinha.
    response.writeHead(400).end()
  }
}).listen(Number(PORT), () => console.log(`Ouvindo na porta ${PORT}`))
