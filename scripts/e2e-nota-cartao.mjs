// E2E da edição rápida de nota no cartão de perfil (issue #891).
// Uso: backend rodando com Postgres descartável e Vite web apontando para ele:
//   (frontend) WEB_BACKEND_URL=http://127.0.0.1:18080 yarn dev:web
//   APP=http://localhost:5175/ BACKEND_LOG=<log> SHOTS=<dir> VIDEOS=<dir> node scripts/e2e-nota-cartao.mjs
import { mkdirSync } from 'fs'
import { createRequire } from 'module'
import { createE2E } from './lib/e2e.mjs'

const require = createRequire(new URL('../frontend/package.json', import.meta.url))
const { chromium } = require('playwright')

const APP = process.env.APP ?? 'http://localhost:5175/'
const API = new URL('api', APP).toString()
const SHOTS = process.env.SHOTS ?? '/tmp/salinha-e2e-nota-cartao'
const VIDEOS = process.env.VIDEOS ?? SHOTS
mkdirSync(SHOTS, { recursive: true })
mkdirSync(VIDEOS, { recursive: true })

const run = Date.now().toString(36)
const { request: api, makeUser } = createE2E({ api: API, run })

const failures = []
const check = (name, cond, extra = '') => {
  console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${cond ? '' : '  ' + extra}`)
  if (!cond) failures.push(name)
}

const ana = await makeUser('ana')
const bia = await makeUser('bia')
const as = (u) => (path, method, body) => api(path, { token: u.token, method, body })
const [asAna, asBia] = [as(ana), as(bia)]

await asAna('/friends/request', 'POST', { username: bia.username })
await asBia(`/friends/${ana.username}/accept`, 'PUT')
const { body: server } = await asAna('/servers', 'POST', { name: `Notas ${run}` })
const { body: channels } = await asAna(`/servers/${server.id}/channels`)
const geral = channels.find((c) => c.name === 'geral')
const { body: dm } = await asBia(`/conversations/with/${ana.id}`)
await asAna(`/conversations/${dm.id}/messages`, 'POST', { content: 'oi bia!' })
// Cria um perfil do servidor para ana para ativar "Perfil neste servidor".
await asAna(`/servers/${server.id}/my-profile`, 'PATCH', { bio: 'Perfil exclusivo deste servidor' })

const browser = await chromium.launch({ executablePath: process.env.CHROME })
const errors = []

async function openClient(user, { viewport = { width: 1280, height: 800 }, record = false } = {}) {
  const context = await browser.newContext({
    viewport,
    hasTouch: viewport.width < 600,
    ...(record ? { recordVideo: { dir: VIDEOS, size: viewport } } : {})
  })
  const page = await context.newPage()
  page.setDefaultNavigationTimeout(120000)
  page.on('pageerror', (e) => errors.push(`[${user.name}] ${e.message}`))
  await page.goto(APP + 'login')
  await page.fill('input[autocomplete=username]', user.email)
  await page.fill('input[type=password]', user.password)
  await page.click('button[type=submit]')
  await page.waitForURL((url) => !url.href.includes('login'), { timeout: 120000 })
  for (let quiet = 0; quiet < 3; ) {
    await page.waitForTimeout(450)
    const open = await page.getByRole('dialog').count()
    if (open) await page.keyboard.press('Escape')
    quiet = open ? 0 : quiet + 1
  }
  return { context, page }
}

const pause = (page, ms = 700) => page.waitForTimeout(ms)
const shot = (page, name) => page.screenshot({ path: `${SHOTS}/${name}.png` })
const meStatusText = async () => (await asAna('/users/me')).body?.status_text

let anaCtx
let anaVideoPath = null
try {
  const anaClient = await openClient(ana, { viewport: { width: 1280, height: 800 }, record: true })
  anaCtx = anaClient.context
  const page = anaClient.page
  const biaClient = await openClient(bia, { viewport: { width: 1280, height: 800 } })
  const biaPage = biaClient.page

  // 1. Adicionar nota vazia pelo balão no próprio cartão
  await page.goto(APP + 'friends')
  await pause(page, 800)
  await page.getByRole('button', { name: 'Abrir meu perfil' }).click()
  const card = page.getByRole('dialog', { name: 'Perfil de ana' })
  await card.waitFor()
  await pause(page, 600)
  await card.getByRole('button', { name: 'Adicionar uma nota' }).click()
  const globalEditor = card.getByRole('region', { name: 'Nota' })
  await globalEditor.waitFor()
  await shot(page, '1-editor-vazio-1280')
  const box = globalEditor.getByRole('textbox', { name: 'Nota' })
  await box.fill('Testando nota rápida')
  await pause(page, 500)
  await globalEditor.getByRole('button', { name: 'Salvar' }).click()
  await card.getByRole('button', { name: 'Editar nota' }).waitFor()
  await pause(page, 700)
  check('1. nota salva no cartão', (await card.getByRole('button', { name: 'Editar nota' }).innerText()).includes('Testando nota rápida'))
  check('1. nota persistida na API (GET /users/me)', (await meStatusText()) === 'Testando nota rápida')
  check('1. UserBar mostra a nova nota', (await page.getByRole('button', { name: 'Abrir meu perfil' }).innerText()).includes('Testando nota rápida'))
  await shot(page, '2-nota-salva-1280')

  // 2. Editar nota preenchida + Escape fecha só o editor + Enter salva + WS tempo real para Bia
  await card.getByRole('button', { name: 'Editar nota' }).click()
  await globalEditor.waitFor()
  await pause(page, 500)
  await page.keyboard.press('Escape')
  await pause(page, 400)
  check('2. Esc fecha só o editor inline', (await globalEditor.count()) === 0 && (await card.isVisible()))

  await card.getByRole('button', { name: 'Editar nota' }).click()
  await globalEditor.waitFor()
  await box.fill('Jogando na Salinha')
  await pause(page, 500)
  await box.press('Enter')
  await pause(page, 800)
  check('2. Enter salva nova nota', (await card.getByRole('button', { name: 'Editar nota' }).innerText()).includes('Jogando na Salinha'))
  check('2. API atualizada para nova nota', (await meStatusText()) === 'Jogando na Salinha')

  await biaPage.goto(APP + `dm/${ana.id}`)
  await biaPage.locator('main').getByText('oi bia!').waitFor({ timeout: 60000 })
  await biaPage.locator('main').getByRole('button', { name: 'Perfil de ana' }).first().click()
  const biaCard = biaPage.getByRole('dialog', { name: 'Perfil de ana' })
  await biaCard.getByText('Jogando na Salinha').waitFor({ timeout: 15000 })
  check('2. Bia recebe a nota atualizada em tempo real', await biaCard.getByText('Jogando na Salinha').isVisible())
  await shot(biaPage, '3-bia-ve-nota-1280')

  // 3. Validação > 128 caracteres
  await card.getByRole('button', { name: 'Editar nota' }).click()
  await globalEditor.waitFor()
  await box.fill('x'.repeat(129))
  await pause(page, 600)
  check('3. alerta de limite > 128 caracteres', await globalEditor.getByRole('alert').getByText('Até 128 caracteres.').isVisible())
  check('3. botão Salvar desabilitado acima do limite', await globalEditor.getByRole('button', { name: 'Salvar' }).isDisabled())
  await shot(page, '4-validacao-limite-1280')
  await globalEditor.getByRole('button', { name: 'Cancelar' }).click()
  await pause(page, 400)

  // 4. Escopo do servidor: salvar nota só do servidor, alternar para global, e "Usar nota global"
  await page.keyboard.press('Escape')
  await pause(page, 400)
  await page.goto(APP + `servers/${server.id}/channels/${geral.id}`)
  await pause(page, 900)
  await page.getByRole('button', { name: 'Abrir meu perfil' }).click()
  const srvCard = page.getByRole('dialog', { name: 'Perfil de ana' })
  await srvCard.waitFor()
  await pause(page, 600)
  await srvCard.getByRole('button', { name: 'Editar nota' }).click()
  const srvEditor = srvCard.getByRole('region', { name: 'Nota neste servidor' })
  await srvEditor.waitFor()
  check('4. título mostra "Nota neste servidor"', await srvEditor.isVisible())
  await srvEditor.getByRole('textbox', { name: 'Nota neste servidor' }).fill('Nota só do servidor')
  await pause(page, 500)
  await srvEditor.getByRole('button', { name: 'Salvar' }).click()
  await pause(page, 800)
  check('4. nota do servidor aplicada no cartão', (await srvCard.getByRole('button', { name: 'Editar nota' }).innerText()).includes('Nota só do servidor'))
  await shot(page, '5-nota-servidor-1280')

  await srvCard.getByRole('button', { name: 'Ver perfil global' }).click()
  await pause(page, 600)
  check('4. perfil global preserva "Jogando na Salinha"', (await srvCard.getByRole('button', { name: 'Editar nota' }).innerText()).includes('Jogando na Salinha'))
  check('4. API global continua intacta', (await meStatusText()) === 'Jogando na Salinha')

  await srvCard.getByRole('button', { name: 'Ver perfil do servidor' }).click()
  await pause(page, 600)
  await srvCard.getByRole('button', { name: 'Editar nota' }).click()
  await srvEditor.waitFor()
  await shot(page, '6-editor-servidor-1280')
  await srvEditor.getByRole('button', { name: 'Usar nota global' }).click()
  await pause(page, 800)
  check('4. "Usar nota global" herda nota global', (await srvCard.getByRole('button', { name: 'Editar nota' }).innerText()).includes('Jogando na Salinha'))

  // 5. Voltar para friends (global) e limpar a nota
  await page.keyboard.press('Escape')
  await pause(page, 400)
  await page.goto(APP + 'friends')
  await pause(page, 700)
  await page.getByRole('button', { name: 'Abrir meu perfil' }).click()
  await card.waitFor()
  await card.getByRole('button', { name: 'Editar nota' }).click()
  await globalEditor.waitFor()
  await pause(page, 400)
  await globalEditor.getByRole('button', { name: 'Limpar' }).click()
  await card.getByRole('button', { name: 'Adicionar uma nota' }).waitFor()
  await pause(page, 700)
  check('5. limpar volta para "Adicionar uma nota"', await card.getByRole('button', { name: 'Adicionar uma nota' }).isVisible())
  check('5. API confirma nota vazia', (await meStatusText()) === '')

  // 6. Perfil completo (UserProfileModal) + responsivo em 768 e 360 px
  await card.getByRole('button', { name: /ana/i }).first().click()
  const modal = page.getByRole('dialog', { name: 'Perfil de ana' }).last()
  await modal.waitFor()
  await pause(page, 600)
  await modal.getByRole('button', { name: 'Adicionar uma nota' }).click()
  const modalEditor = modal.getByRole('region', { name: 'Nota' })
  await modalEditor.waitFor()
  await modalEditor.getByRole('textbox', { name: 'Nota' }).fill('Editada no modal')
  await pause(page, 500)
  await shot(page, '7-modal-editor-1280')
  await modalEditor.getByRole('button', { name: 'Salvar' }).click()
  await pause(page, 600)
  check('6. nota salva no UserProfileModal', (await meStatusText()) === 'Editada no modal')

  // Responsivo 768 px
  await page.setViewportSize({ width: 768, height: 800 })
  await pause(page, 500)
  await modal.getByRole('button', { name: 'Editar nota' }).click()
  await modalEditor.waitFor()
  const rect768 = await modalEditor.boundingBox()
  check('6. editor cabe em 768px', Boolean(rect768 && rect768.x >= 0 && rect768.x + rect768.width <= 768), JSON.stringify(rect768))
  await shot(page, '8-modal-editor-768')

  // Responsivo 360 px
  await page.setViewportSize({ width: 360, height: 740 })
  await pause(page, 500)
  const rect360 = await modalEditor.boundingBox()
  check('6. editor cabe em 360px', Boolean(rect360 && rect360.x >= 0 && rect360.x + rect360.width <= 360), JSON.stringify(rect360))
  await shot(page, '9-modal-editor-360')

  await modalEditor.getByRole('button', { name: 'Cancelar' }).click()
  await pause(page, 500)

  const video = page.video()
  await biaClient.context.close()
  await page.close()
  if (video) anaVideoPath = await video.path()
  await anaCtx.close()
  anaCtx = null
} catch (err) {
  failures.push(String(err))
  console.error(err)
} finally {
  if (anaCtx) {
    try { await anaCtx.close() } catch { /* ignore */ }
  }
  await browser.close()
}

if (anaVideoPath) console.log(`VIDEO=${anaVideoPath}`)
if (errors.length) console.log('erros da página:', errors)
console.log(failures.length ? `\n${failures.length} falha(s): ${failures.join('; ')}` : '\ntudo certo')
process.exit(failures.length ? 1 : 0)
