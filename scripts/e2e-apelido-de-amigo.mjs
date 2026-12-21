// E2E do apelido de amigo e da nota particular (app web): a Ana dá um apelido à
// Bia e escreve uma nota; vale na lista de amigos, na DM, no grupo e nas buscas,
// não vale dentro do servidor (nem em tópico), e a Bia não tem como saber. Use um banco
// descartável (cria usuários e um servidor).
// Uso: backend rodando e o app web servido com o proxy do backend:
//   (frontend) WEB_BACKEND_URL=http://localhost:8080 yarn dev:web
//   APP=http://localhost:5175/ BACKEND_LOG=<saída do backend> SHOTS=/tmp/amigos node scripts/e2e-apelido-de-amigo.mjs
import { mkdirSync } from 'fs'
import { createRequire } from 'module'
import { createE2E } from './lib/e2e.mjs'
const require = createRequire(new URL('../frontend/package.json', import.meta.url))
const { chromium } = require('playwright')

const APP = process.env.APP ?? 'http://localhost:5175/'
const API = new URL('api', APP).toString()
const SHOTS = process.env.SHOTS ?? '/tmp/salinha-e2e-apelido-de-amigo'
mkdirSync(SHOTS, { recursive: true })
const run = Date.now().toString(36)
const { request: api, makeUser } = createE2E({ api: API, run })
const NICK = 'Prima Querida'
const NOTE = 'deve um café'

const failures = []
const check = (name, cond, extra = '') => {
  console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${cond ? '' : '  ' + extra}`)
  if (!cond) failures.push(name)
}

const ana = await makeUser('ana')
const bia = await makeUser('bia')
const caio = await makeUser('caio')
const as = (u) => (path, method, body) => api(path, { token: u.token, method, body })
const [asAna, asBia] = [as(ana), as(bia)]
for (const u of [bia, caio]) {
  await asAna('/friends/request', 'POST', { username: u.username })
  await as(u)(`/friends/${ana.username}/accept`, 'PUT')
}
const { body: server } = await asAna('/servers', 'POST', { name: `Amigos ${run}` })
const { body: code } = await asAna(`/servers/${server.id}/invite-code`)
await asBia('/invites/join', 'POST', { code: code.code })
const { body: channels } = await asAna(`/servers/${server.id}/channels`)
const geral = channels.find((c) => c.name === 'geral')
await asBia(`/channels/${geral.id}/messages`, 'POST', { content: 'oi do servidor' })
const { body: topic } = await asBia(`/channels/${geral.id}/topics`, 'POST', { name: 'Churrasco' })
await asBia(`/channels/${topic.id}/messages`, 'POST', { content: 'oi do tópico' })
await asAna(`/topics/${topic.id}/members/me`, 'PUT')
const { body: dm } = await asBia(`/conversations/with/${ana.id}`)
await asBia(`/conversations/${dm.id}/messages`, 'POST', { content: 'oi da DM' })
const { body: group } = await asAna('/conversations/group', 'POST', { user_ids: [bia.id, caio.id] })

// API: só quem escreveu lê, e só amigo ganha apelido.
const before = [await asBia('/users/me/friend-nicknames'), await asBia(`/users/${ana.id}/personal-note`), await asBia(`/users/${ana.id}/profile`), await asBia('/friends')]
check('dar apelido', (await asAna(`/users/${bia.id}/friend-nickname`, 'PUT', { nickname: ` ${NICK} ` })).body?.nickname === NICK)
check('escrever nota', (await asAna(`/users/${bia.id}/personal-note`, 'PUT', { note: NOTE })).body?.note === NOTE)
const after = [await asBia('/users/me/friend-nicknames'), await asBia(`/users/${ana.id}/personal-note`), await asBia(`/users/${ana.id}/profile`), await asBia('/friends')]
check('a Bia recebe as mesmas respostas de antes', JSON.stringify(before.map((r) => r.body)) === JSON.stringify(after.map((r) => r.body)))
check('apelido só para amigo', (await asBia(`/users/${caio.id}/friend-nickname`, 'PUT', { nickname: 'x' })).body?.code === 'not_friends')
check('nota vale para quem não é amigo', (await asBia(`/users/${caio.id}/personal-note`, 'PUT', { note: 'x' })).status === 200)
check('nota com 501 caracteres é recusada', (await asAna(`/users/${bia.id}/personal-note`, 'PUT', { note: 'a'.repeat(501) })).status === 400)
await asAna(`/friends/${bia.username}`, 'DELETE')
check('desfeita a amizade, o apelido some', (await asAna('/users/me/friend-nicknames')).body.length === 0)
check('e a nota continua', (await asAna(`/users/${bia.id}/personal-note`)).body.note === NOTE)
await asAna('/friends/request', 'POST', { username: bia.username })
await asBia(`/friends/${ana.username}/accept`, 'PUT')
check('a amizade voltou, o apelido também', (await asAna('/users/me/friend-nicknames')).body[0]?.nickname === NICK)

const browser = await chromium.launch({ executablePath: process.env.CHROME })
const errors = []
async function openClient(user, viewport = { width: 1280, height: 800 }) {
  const context = await browser.newContext({ viewport, hasTouch: viewport.width < 600 })
  const page = await context.newPage()
  page.setDefaultNavigationTimeout(120000)
  page.on('pageerror', (e) => errors.push(`[${user.name}] ${e.message}`))
  await page.goto(APP + 'login')
  await page.fill('input[autocomplete=username]', user.email)
  await page.fill('input[type=password]', user.password)
  await page.click('button[type=submit]')
  await page.waitForURL((url) => !url.href.includes('login'), { timeout: 120000 })
  // Anúncios e avisos do primeiro acesso abrem por cima, um depois do outro.
  for (let quiet = 0; quiet < 3; ) {
    await page.waitForTimeout(500)
    const open = await page.getByRole('dialog').count()
    if (open) await page.keyboard.press('Escape')
    quiet = open ? 0 : quiet + 1
  }
  return page
}
const seen = (page, text) => page.getByText(text, { exact: true }).first().waitFor({ timeout: 60000 }).then(() => true, () => false)
const main = (page) => page.locator('main')
const shot = (page, name) => page.screenshot({ path: `${SHOTS}/${name}.png` })

try {
  const page = await openClient(ana)
  const phone = await openClient(ana, { width: 360, height: 740 })
  const biaPage = await openClient(bia)

  await page.goto(APP + 'friends')
  await page.getByRole('button', { name: /^Todos/ }).first().click()
  check('lista de amigos com o apelido', await seen(main(page), NICK))
  const search = main(page).getByPlaceholder(/buscar/i).first()
  for (const term of ['prima', 'bia']) {
    await search.fill(term)
    check(`a busca de amigos acha por "${term}"`, await seen(main(page), NICK))
  }
  await shot(page, '1-amigos')

  await page.goto(APP + `dm/${bia.id}`)
  await main(page).getByText('oi da DM').waitFor({ timeout: 60000 })
  check('DM: autor e cabeçalho com o apelido', (await seen(main(page), NICK)) && (await main(page).getByText(NICK, { exact: true }).count()) >= 2)
  await shot(page, '2-dm')

  await page.goto(APP + `dm/c/${group.id}`)
  check('grupo: membro com o apelido', await seen(main(page), NICK))
  await shot(page, '3-grupo')

  await page.goto(APP + `servers/${server.id}/channels/${geral.id}`)
  await main(page).getByText('oi do servidor').waitFor({ timeout: 60000 })
  check('servidor: nada muda', (await page.getByText(NICK).count()) === 0 && (await seen(main(page), 'bia')))
  await shot(page, '4-servidor')

  await page.goto(APP + `servers/${server.id}/channels/${geral.id}/topicos/${topic.id}`)
  await main(page).getByText('oi do tópico').waitFor({ timeout: 60000 })
  check('tópico: vale o nome do servidor', (await page.getByText(NICK).count()) === 0 && (await seen(main(page), 'bia')))
  await shot(page, '4b-topico')

  // Cartão: apelido em destaque, nome de verdade embaixo; editar e sair do campo salva.
  await page.goto(APP + `dm/${bia.id}`)
  await main(page).getByRole('button', { name: `Perfil de ${NICK}` }).first().click()
  const card = page.getByRole('dialog', { name: `Perfil de ${NICK}` })
  await card.waitFor()
  check('cartão: apelido e nome de verdade', (await card.getByTitle('Nome de exibição').innerText()) === 'bia')
  const note = card.getByLabel('Nota')
  await page.waitForFunction((el) => !el.disabled, await note.elementHandle())
  check('cartão: a nota', (await note.inputValue()) === NOTE)
  await shot(page, '5-cartao')
  await note.fill('pagou o café')
  await card.getByLabel('Apelido de amigo').focus()
  await page.waitForTimeout(500)
  check('sair do campo salva', (await asAna(`/users/${bia.id}/personal-note`)).body.note === 'pagou o café')
  // Fechar pelo Esc e pelo clique fora, com o texto pela metade, também salva.
  await card.getByLabel('Apelido de amigo').fill('Mana')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(500)
  check('Esc salva o que faltava', (await asAna('/users/me/friend-nicknames')).body[0]?.nickname === 'Mana')
  check('a tela muda na hora', await seen(main(page), 'Mana'))
  await main(page).getByRole('button', { name: 'Perfil de Mana' }).first().click()
  const card2 = page.getByRole('dialog', { name: 'Perfil de Mana' })
  await page.waitForFunction((el) => !el.disabled, await card2.getByLabel('Nota').elementHandle())
  await card2.getByLabel('Nota').fill('clique fora')
  await page.mouse.click(1000, 400)
  await page.waitForTimeout(500)
  check('clicar fora salva', (await asAna(`/users/${bia.id}/personal-note`)).body.note === 'clique fora')

  // Sem rede ao fechar: avisa, e o texto volta quando o cartão reabre.
  const openCard = async () => {
    await main(page).getByRole('button', { name: 'Perfil de Mana' }).first().click()
    await page.waitForFunction((el) => !el.disabled, await card2.getByLabel('Nota').elementHandle())
  }
  await openCard()
  await page.route('**/personal-note', (r) => (r.request().method() === 'PUT' ? r.abort() : r.continue()))
  await card2.getByLabel('Nota').fill('não se perde')
  await page.keyboard.press('Escape')
  check('falha ao salvar avisa', await seen(page, 'Não foi possível salvar a nota.'))
  await page.unroute('**/personal-note')
  await openCard()
  check('o texto que falhou volta no campo', (await card2.getByLabel('Nota').inputValue()) === 'não se perde')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(500)
  check('e é salvo ao fechar', (await asAna(`/users/${bia.id}/personal-note`)).body.note === 'não se perde')

  // O outro aparelho da Ana acompanha; a Bia não vê nada.
  await phone.goto(APP + `dm/${bia.id}`)
  check('outro aparelho: apelido na DM', await seen(main(phone), 'Mana'))
  await asAna(`/users/${bia.id}/friend-nickname`, 'PUT', { nickname: 'Bibi' })
  check('outro aparelho: troca ao vivo', await seen(main(phone), 'Bibi'))
  await main(phone).getByRole('button', { name: 'Perfil de Bibi' }).first().click()
  const small = phone.getByRole('dialog', { name: 'Perfil de Bibi' })
  await small.getByLabel('Nota').waitFor()
  await phone.waitForTimeout(500)
  await shot(phone, '6-celular-cartao')
  // O teclado do celular encolhe a janela: o cartão não pode fechar.
  await small.getByLabel('Nota').click()
  await phone.setViewportSize({ width: 360, height: 400 })
  await phone.waitForTimeout(400)
  const box = await small.getByLabel('Nota').boundingBox()
  check('com o teclado aberto o cartão continua e a nota está à vista', !!box && box.y >= 0 && box.y + box.height <= 400, JSON.stringify(box))
  await shot(phone, '7-celular-teclado')

  await biaPage.goto(APP + `dm/${ana.id}`)
  await main(biaPage).getByText('oi da DM').waitFor({ timeout: 60000 })
  const text = await biaPage.locator('body').innerText()
  check('a Bia não vê apelido nem nota', !/Prima|Mana|Bibi|café|clique fora|não se perde/.test(text))

  for (const width of [768, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    await page.goto(APP + 'friends')
    await page.waitForTimeout(800)
    await shot(page, `8-amigos-${width}`)
  }
} catch (err) {
  failures.push(String(err))
  console.error(err)
} finally {
  await browser.close()
}

if (errors.length) console.log('erros da página:', errors)
console.log(failures.length ? `\n${failures.length} falha(s): ${failures.join('; ')}` : '\ntudo certo')
process.exit(failures.length ? 1 : 0)
