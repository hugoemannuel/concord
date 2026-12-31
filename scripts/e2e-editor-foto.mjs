// Editor de foto do anexo num navegador de verdade, sem backend nem login: orientação do EXIF, metadados,
// recorte, giro, risco, desfazer, transparência, foto enorme, teclado, foco e 360 px.
// Uso: node scripts/e2e-editor-foto.mjs [pasta para os prints]   (SO=texto roda só os testes com esse nome)
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const shots = process.argv[2]
if (shots) mkdirSync(shots, { recursive: true })
const frontend = fileURLToPath(new URL('../frontend', import.meta.url))
const require = createRequire(`${frontend}/package.json`)
const { createServer } = await import(require.resolve('vite'))
const { default: react } = await import(require.resolve('@vitejs/plugin-react'))
const { default: tailwindcss } = await import(require.resolve('@tailwindcss/vite'))
const { chromium } = require('playwright')

const FIXTURE = '/editor-foto-fixture.tsx'
const fixture = `
import React from 'react'
import { createRoot } from 'react-dom/client'
import { useAttachmentDraft } from '/src/renderer/src/features/chat/hooks/useAttachmentDraft.ts'
import ComposerAttachments from '/src/renderer/src/features/chat/components/ComposerAttachments.tsx'
import ImageEditorHost from '/src/renderer/src/features/imageEditor/components/ImageEditorHost.tsx'
import { useImageEditorStore } from '/src/renderer/src/features/imageEditor/store/imageEditorStore.ts'
import { useToastStore } from '/src/renderer/src/shared/store/toastStore.ts'
import '/src/renderer/src/assets/main.css'

const upload = async (_room, file, meta) => {
  window.sent.push({ file, meta })
  return { id: 'a' + window.sent.length }
}
window.toasts = useToastStore
window.sent = []
window.editor = useImageEditorStore
function Fixture() {
  const draft = useAttachmentDraft('channel:c1', upload, 'any')
  window.draft = draft
  return <div style={{ padding: 16 }}>
    <ComposerAttachments drafts={draft.drafts} onRemove={draft.remove} onReplace={draft.replace} />
    <ImageEditorHost />
  </div>
}
createRoot(document.getElementById('root')).render(<Fixture />)
`

const server = await createServer({
  root: frontend,
  configFile: false,
  logLevel: 'error',
  assetsInclude: ['**/*.wasm', '**/*.tflite'],
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'editor-foto-fixture',
      resolveId: (id) => (id === FIXTURE ? id : undefined),
      load: (id) => (id === FIXTURE ? fixture : undefined),
      configureServer(s) {
        s.middlewares.use(async (req, res, next) => {
          if (req.url !== '/') return next()
          const html = `<html class="dark"><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><div id="root"></div><script type="module" src="${FIXTURE}"></script></body></html>`
          res.setHeader('Content-Type', 'text/html')
          res.end(await s.transformIndexHtml('/', html))
        })
      }
    }
  ],
  server: { host: '127.0.0.1', port: 0 }
})
await server.listen()
const url = `http://127.0.0.1:${server.httpServer.address().port}/`
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined })

/** Roda na página: monta os arquivos de teste. */
const helpers = () => {
  const blobOf = (canvas, type, q) => new Promise((r) => canvas.toBlob(r, type, q))
  const quadrants = (w, h) => {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const x = c.getContext('2d')
    // Vermelho em cima à esquerda, verde em cima à direita, azul embaixo à esquerda, branco no resto.
    for (const [color, l, t] of [['#f00', 0, 0], ['#0f0', 1, 0], ['#00f', 0, 1], ['#fff', 1, 1]]) {
      x.fillStyle = color
      x.fillRect((l * w) / 2, (t * h) / 2, w / 2, h / 2)
    }
    return c
  }
  /** Bloco EXIF com a orientação e um texto no lugar do GPS. */
  const exif = (orientation) => {
    const tiff = [0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, orientation, 0, 0, 0, 0, 0, 0]
    const body = [...'Exif\0\0'].map((c) => c.charCodeAt(0)).concat(tiff, [...'GPS-SECRETO'].map((c) => c.charCodeAt(0)))
    return new Uint8Array([0xff, 0xe1, (body.length + 2) >> 8, (body.length + 2) & 255, ...body])
  }
  window.make = {
    jpeg: async (w, h, orientation) => {
      const bytes = new Uint8Array(await (await blobOf(quadrants(w, h), 'image/jpeg', 0.95)).arrayBuffer())
      return new File([bytes.slice(0, 2), exif(orientation), bytes.slice(2)], 'praia.jpg', { type: 'image/jpeg' })
    },
    png: async (w, h) => {
      const c = quadrants(w, h)
      c.getContext('2d').clearRect(w / 2, h / 2, w / 2, h / 2)
      return new File([await blobOf(c, 'image/png')], 'logo.png', { type: 'image/png' })
    },
    gif: async () => new File([new TextEncoder().encode('GIF89a......')], 'gato.gif', { type: 'image/gif' })
  }
  window.last = () => window.sent.at(-1)
  /** Cores (r,g,b,a) do arquivo nos pontos pedidos, de 0 a 1. */
  window.look = async (file, points) => {
    const b = await createImageBitmap(file)
    const c = document.createElement('canvas')
    c.width = b.width
    c.height = b.height
    const x = c.getContext('2d')
    x.drawImage(b, 0, 0)
    const colors = points.map(([px, py]) => [...x.getImageData(Math.floor(px * b.width), Math.floor(py * b.height), 1, 1).data])
    return { width: b.width, height: b.height, colors }
  }
}

const near = (got, want, what) => want.forEach((v, i) => assert.ok(Math.abs(got[i] - v) < 45, `${what}: ${got} ≠ ${want}`))
const RED = [255, 0, 0, 255]
const GREEN = [0, 255, 0, 255]
const BLUE = [0, 0, 255, 255]
const WHITE = [255, 255, 255, 255]
const CORNERS = [[0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]]

async function open(viewport, make, options = {}) {
  const page = await browser.newPage({ viewport, ...options })
  page.on('pageerror', (e) => assert.fail(`erro na página: ${e.stack}`))
  await page.goto(url)
  await page.waitForFunction(() => window.draft)
  await page.evaluate(helpers)
  await page.evaluate(make)
  return page
}
const button = (page, name) => page.getByRole('button', { name, exact: true })
const dialog = (page) => page.getByRole('dialog', { name: 'Editar foto' })
async function openEditor(page) {
  await button(page, 'Editar foto').click()
  await page.getByRole('img', { name: 'Prévia da foto' }).waitFor()
}
async function finish(page) {
  const before = await page.evaluate(() => window.sent.length)
  await button(page, 'Concluir').click()
  await page.waitForFunction((n) => window.sent.length > n, before, { timeout: 60_000 })
}
const sent = (page, points) =>
  page.evaluate(async (at) => {
    const { file, meta } = window.last()
    const raw = new TextDecoder('latin1').decode(await file.arrayBuffer())
    return { ...(await window.look(file, at)), name: file.name, type: file.type, size: file.size, meta, leaked: /Exif|GPS-SECRETO/.test(raw) }
  }, points)
const shot = (page, name) => shots && page.screenshot({ path: `${shots}/${name}.png` })
const near1 = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) <= tolerance, `${what}: ${a} ≠ ${b}`)

const tests = {
  'foto deitada pelo EXIF: gira a partir do que se vê, sem metadado': async () => {
    // 400x200 com orientação 6: aparece 200x400 (o vermelho vai para cima à direita).
    const page = await open({ width: 1280, height: 800 }, async () => window.draft.addFiles([await window.make.jpeg(400, 200, 6)]))
    await openEditor(page)
    await button(page, 'Recortar e girar').click()
    await shot(page, 'recorte-1280')
    await button(page, 'Girar').click()
    await finish(page)
    const out = await sent(page, CORNERS)
    assert.deepEqual([out.width, out.height, out.type, out.name], [400, 200, 'image/jpeg', 'praia.jpg'])
    // Duas voltas de 90° (a do EXIF e a do botão): de ponta-cabeça.
    ;[WHITE, BLUE, GREEN, RED].forEach((c, i) => near(out.colors[i], c, `canto ${i}`))
    assert.equal(out.leaked, false, 'o arquivo editado não leva EXIF')
    assert.deepEqual([out.meta.width, out.meta.height], [400, 200])
    assert.equal(await page.evaluate(() => window.draft.drafts.length), 1, 'continua o mesmo anexo')
    await page.close()
  },

  'recorte arrastado, espelho, desfazer e voltar ao original': async () => {
    const page = await open({ width: 1280, height: 800 }, async () => window.draft.addFiles([await window.make.jpeg(1000, 500, 1)]))
    await openEditor(page)
    await button(page, 'Recortar e girar').click()
    await button(page, '1:1').click()
    await button(page, 'Livre').click()
    await button(page, 'Desfazer').click()
    await button(page, 'Desfazer').click()
    assert.equal(await button(page, 'Desfazer').isDisabled(), true)
    const stage = await page.getByRole('img', { name: 'Prévia da foto' }).boundingBox()
    const grip = page.getByRole('group', { name: /Canto de baixo à direita/ })
    const from = await grip.boundingBox()
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
    await page.mouse.down()
    await page.mouse.move(stage.x + stage.width * 0.7, stage.y + stage.height * 0.7, { steps: 5 })
    await page.mouse.move(stage.x + stage.width / 2, stage.y + stage.height / 2, { steps: 5 })
    await page.mouse.up()
    await finish(page)
    const quarter = await sent(page, [[0.5, 0.5]])
    near1(quarter.width, 500, 5, 'largura')
    near1(quarter.height, 250, 5, 'altura')
    near(quarter.colors[0], RED, 'ficou o quarto vermelho')

    // Reabre de onde parou; volta ao original e espelha.
    await openEditor(page)
    await button(page, 'Voltar ao original').click()
    await button(page, 'Recortar e girar').click()
    await button(page, 'Espelhar').click()
    await finish(page)
    const mirrored = await sent(page, CORNERS)
    assert.equal(mirrored.width, 1000)
    near(mirrored.colors[0], GREEN, 'espelhada')

    await openEditor(page)
    await button(page, 'Voltar ao original').click()
    await finish(page)
    assert.equal(await page.evaluate(async () => /GPS-SECRETO/.test(new TextDecoder('latin1').decode(await window.last().file.arrayBuffer()))), true, 'sem edição vai o próprio original')
    assert.equal(await page.evaluate(() => window.draft.drafts[0].edit), undefined)
    await page.close()
  },

  'risco aparece no lugar certo do arquivo, com transparência mantida': async () => {
    const page = await open({ width: 1280, height: 800 }, async () => window.draft.addFiles([await window.make.png(800, 400)]))
    await openEditor(page)
    await button(page, 'Desenhar').click()
    await button(page, 'Grossa').click()
    await button(page, 'Preto').click()
    const area = await page.getByTestId('area-de-risco').boundingBox()
    await page.mouse.move(area.x + area.width * 0.1, area.y + area.height * 0.25)
    await page.mouse.down()
    await page.mouse.move(area.x + area.width * 0.4, area.y + area.height * 0.25, { steps: 8 })
    await page.mouse.up()
    await shot(page, 'risco-1280')
    await finish(page)
    const out = await sent(page, [[0.25, 0.25], [0.25, 0.1], [0.8, 0.8]])
    assert.deepEqual([out.type, out.name], ['image/png', 'logo.png'])
    near(out.colors[0], [0, 0, 0, 255], 'o risco')
    near(out.colors[1], RED, 'fora do risco')
    assert.equal(out.colors[2][3], 0, 'o transparente continua transparente')
    await page.close()
  },

  'teclado: setas recortam, Enter confirma e conclui, Esc pergunta antes de perder, foco volta': async () => {
    const page = await open({ width: 1024, height: 700 }, async () => window.draft.addFiles([await window.make.jpeg(1000, 1000, 1)]))
    await button(page, 'Editar foto').focus()
    await page.keyboard.press('Enter')
    await page.getByRole('img', { name: 'Prévia da foto' }).waitFor()
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press('Tab')
      assert.equal(await dialog(page).evaluate((d) => d.contains(document.activeElement)), true, 'o foco não sai do editor')
    }
    await button(page, 'Recortar e girar').focus()
    await page.keyboard.press('Enter')
    await page.getByRole('group', { name: /Canto de cima à esquerda/ }).focus()
    for (let i = 0; i < 10; i++) await page.keyboard.press('Shift+ArrowRight')
    await page.keyboard.press('Enter')
    assert.equal(await button(page, 'Girar').count(), 0, 'Enter fecha a ferramenta')
    await page.keyboard.press('Escape')
    await page.getByText('Descartar a edição?').waitFor()
    await shot(page, 'descartar')
    await page.keyboard.press('Escape')
    assert.equal(await dialog(page).count(), 1, 'Esc na pergunta volta para o editor')
    await dialog(page).focus()
    const before = await page.evaluate(() => window.sent.length)
    await page.keyboard.press('Enter')
    await page.waitForFunction((n) => window.sent.length > n, before)
    near1((await sent(page, [])).width, 500, 5, 'recortou com as setas')
    assert.equal(await dialog(page).count(), 0)
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'Editar foto', 'o foco volta ao botão')
    await page.keyboard.press('Enter')
    await page.getByRole('img', { name: 'Prévia da foto' }).waitFor()
    await page.keyboard.press('Escape')
    await dialog(page).waitFor({ state: 'detached' })
    await page.close()
  },

  'foto de 48 MP: abre, risca e sai com 4096 no lado maior, sem inchar': async () => {
    const page = await open({ width: 1280, height: 800 }, async () => window.draft.addFiles([await window.make.jpeg(8000, 6000, 1)]))
    const original = await page.evaluate(() => window.draft.drafts[0].file.size)
    await openEditor(page)
    await button(page, 'Recortar e girar').click()
    await button(page, 'Girar').click()
    await finish(page)
    const out = await sent(page, CORNERS)
    assert.deepEqual([out.width, out.height], [3072, 4096])
    near(out.colors[0], BLUE, 'girada')
    assert.ok(out.size <= Math.max(512 * 1024, original * 1.25), `inchou: ${original} → ${out.size}`)
    await page.close()
  },

  'GIF não tem o botão; cada foto da mensagem tem a sua edição; baixar salva a editada': async () => {
    const page = await open({ width: 1280, height: 800 }, async () =>
      window.draft.addFiles([await window.make.gif(), await window.make.jpeg(100, 50, 1), await window.make.png(60, 60)])
    )
    await button(page, 'Editar foto').nth(1).waitFor()
    assert.equal(await button(page, 'Editar foto').count(), 2)
    await button(page, 'Editar foto').first().click()
    await button(page, 'Recortar e girar').click()
    await button(page, 'Girar').click()
    const [download] = await Promise.all([page.waitForEvent('download'), button(page, 'Baixar').click()])
    assert.equal(download.suggestedFilename(), 'praia.jpg')
    await finish(page)
    const names = await page.evaluate(() => window.draft.drafts.map((d) => [d.file.name, Boolean(d.edit)]))
    assert.deepEqual(names, [['gato.gif', false], ['praia.jpg', true], ['logo.png', false]])
    await page.close()
  },

  'texto: escreve, arrasta, aumenta pela alça, edita de novo, desfaz na ordem e sai no arquivo': async () => {
    const page = await open({ width: 1280, height: 800 }, async () => window.draft.addFiles([await window.make.png(800, 400)]))
    await openEditor(page)
    await button(page, 'Texto').click()
    await page.getByRole('textbox', { name: 'Texto na foto' }).fill('OLÁ')
    await button(page, 'Preto').click()
    await button(page, 'Fundo').click()
    await page.getByRole('textbox', { name: 'Texto na foto' }).press('Enter')
    const item = page.getByRole('button', { name: 'Texto: OLÁ' })
    const stage = await page.getByRole('img', { name: 'Prévia da foto' }).boundingBox()
    const middle = (b) => [b.x + b.width / 2, b.y + b.height / 2]
    const drag = async ([x, y], [tx, ty]) => {
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move((x + tx) / 2, (y + ty) / 2, { steps: 4 })
      await page.mouse.move(tx, ty, { steps: 4 })
      await page.mouse.up()
    }
    // Do meio para o quarto vermelho; depois, a alça dobra o tamanho.
    await drag(middle(await item.boundingBox()), [stage.x + stage.width * 0.25, stage.y + stage.height * 0.25])
    const small = await item.boundingBox()
    near1(middle(small)[0], stage.x + stage.width * 0.25, 2, 'arrastou')
    const [cx, cy] = middle(small)
    const [gx, gy] = middle(await page.getByTestId('alca').boundingBox())
    await drag([gx, gy], [cx + (gx - cx) * 2, cy + (gy - cy) * 2])
    const big = await item.boundingBox()
    near1(big.width / small.width, 2, 0.1, 'dobrou')
    await shot(page, 'texto-1280')
    await button(page, 'Desfazer').click()
    near1((await item.boundingBox()).width, small.width, 1, 'desfez só o tamanho')

    // Tocar de novo abre o texto; Enter guarda.
    await item.click()
    if (!(await page.getByRole('textbox').count())) await item.click()
    await page.getByRole('textbox', { name: 'Texto na foto' }).fill('TCHAU')
    await page.getByRole('textbox', { name: 'Texto na foto' }).press('Enter')
    const changed = page.getByRole('button', { name: 'Texto: TCHAU' })
    await changed.focus()
    await page.keyboard.press('ArrowRight')
    await finish(page)
    const box = await sent(page, [[0.25, 0.17], [0.25, 0.25], [0.25, 0.02], [0.8, 0.8]])
    const dark = await page.evaluate(async () => {
      const b = await createImageBitmap(window.last().file)
      const c = new OffscreenCanvas(b.width, b.height).getContext('2d')
      c.drawImage(b, 0, 0)
      const d = c.getImageData(0, 0, 400, 200).data
      let black = 0, white = 0
      for (let i = 0; i < d.length; i += 4) {
        if (d[i] < 30 && d[i + 1] < 30 && d[i + 2] < 30) black++
        if (d[i] > 225 && d[i + 1] > 225 && d[i + 2] > 225) white++
      }
      return { black, white }
    })
    assert.ok(dark.black > 2000 && dark.white > 200, `a caixa preta com letra branca está na foto: ${JSON.stringify(dark)}`)
    near(box.colors[2], RED, 'fora da caixa')

    // Continua editável ao reabrir; Delete apaga e a foto volta a ser a original.
    await openEditor(page)
    await changed.focus()
    await page.keyboard.press('Delete')
    assert.equal(await changed.count(), 0)
    await finish(page)
    assert.equal(await page.evaluate(() => window.draft.drafts[0].edit), undefined)
    await page.close()
  },

  'texto com dois dedos: aumenta e gira': async () => {
    const page = await open({ width: 360, height: 640 }, async () => window.draft.addFiles([await window.make.jpeg(600, 600, 1)]), { hasTouch: true, isMobile: true })
    await openEditor(page)
    await button(page, 'Texto').tap()
    await page.getByRole('textbox', { name: 'Texto na foto' }).fill('oi')
    await shot(page, '360-escrevendo')
    await button(page, 'Pronto').tap()
    const item = page.getByRole('button', { name: 'Texto: oi' })
    const before = await item.evaluate((el) => el.style.width)
    const { x, y, width, height } = await item.boundingBox()
    const [cx, cy] = [x + width / 2, y + height / 2]
    const cdp = await page.context().newCDPSession(page)
    const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([tx, ty], id) => ({ x: tx, y: ty, id })) })
    await touch('touchStart', [[cx - 15, cy]])
    await touch('touchStart', [[cx - 15, cy], [cx + 15, cy]])
    for (const t of [0.5, 1]) {
      const [r, a] = [15 + 15 * t, (Math.PI / 3) * t]
      const [dx, dy] = [r * Math.cos(a), r * Math.sin(a)]
      await touch('touchMove', [[cx - dx, cy - dy], [cx + dx, cy + dy]])
    }
    await touch('touchEnd', [])
    const after = await item.evaluate((el) => [el.style.width, el.style.transform])
    near1(parseFloat(after[0]) / parseFloat(before), 2, 0.1, 'dobrou')
    near1(parseFloat(after[1].match(/rotate\(([\d.-]+)rad/)[1]), Math.PI / 3, 0.05, 'girou 60°')
    const boxes = await dialog(page).evaluate((d) => ({
      small: [...d.querySelectorAll('button')].filter((b) => !b.closest('[data-item]') && Math.min(b.offsetWidth, b.offsetHeight) < 40).map((b) => b.ariaLabel),
      wide: d.scrollWidth > d.clientWidth
    }))
    assert.deepEqual(boxes, { small: [], wide: false })
    await shot(page, '360-texto')
    await item.getByRole('button', { name: 'Apagar' }).tap()
    await item.waitFor({ state: 'detached' })
    await button(page, 'Desfazer').tap()
    await item.waitFor()
    await page.close()
  },

  'figurinha e emoji: escolhe, põe, gira pelo teclado e sai no arquivo; a que não baixa avisa': async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
    page.on('pageerror', (e) => assert.fail(`erro na página: ${e.stack}`))
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
    const sticker = (id) => ({ id, server_id: '', uploader_id: 'u', name: id, content_type: 'image/png', size_bytes: 1, created_at: '' })
    // PNG 1x1 magenta.
    const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z/D/PwAG/gL+DHWJ3gAAAABJRU5ErkJggg==', 'base64')
    const json = (route, body) => route.fulfill({ json: body, headers: cors })
    await page.route(/\/media\/token/, (r) => json(r, { token: 't', expires_at: new Date(Date.now() + 3600_000).toISOString() }))
    await page.route(/\/stickers$/, (r) => json(r, []))
    await page.route(/\/stickers\/packs$/, (r) => json(r, [{ id: 'p', name: 'Pacote', stickers: [sticker('gato'), sticker('quebrada')] }]))
    await page.route(/\/stickers\/gato\/file/, (r) => r.fulfill({ body: pixel, contentType: 'image/png', headers: cors }))
    await page.route(/\/stickers\/quebrada\/file/, (r) => r.fulfill({ status: 404, headers: cors }))
    await page.goto(url)
    await page.waitForFunction(() => window.draft)
    await page.evaluate(helpers)
    await page.evaluate(async () => window.draft.addFiles([await window.make.jpeg(600, 600, 1)]))
    await openEditor(page)
    await button(page, 'Figurinhas e emojis').click()
    await button(page, 'gato').first().click()
    const item = page.getByRole('button', { name: 'Figurinha: gato' })
    await item.waitFor()
    await item.focus()
    for (let i = 0; i < 6; i++) await page.keyboard.press('Shift+ArrowLeft')
    await page.keyboard.press('r')
    await button(page, 'Figurinhas e emojis').click()
    await shot(page, 'seletor-1280')
    await button(page, 'quebrada').first().click()
    await page.waitForFunction(() => window.toasts.getState().toasts.some((t) => /figurinha/.test(t.message)))
    await button(page, 'Figurinhas e emojis').click()
    await page.getByRole('tab', { name: 'Emojis' }).click()
    await page.getByPlaceholder('Buscar emoji…').fill('coração')
    await page.getByRole('tabpanel').getByRole('button').last().click()
    await page.getByRole('button', { name: /^Figurinha: (?!gato)/ }).waitFor()
    await shot(page, 'figurinha-1280')
    await finish(page)
    const out = await sent(page, [[0.2, 0.45], [0.9, 0.1]])
    near(out.colors[0], [255, 0, 255, 255], 'a figurinha magenta')
    near(out.colors[1], GREEN, 'o resto da foto')
    await page.close()
  },

  '360 px com toque: tudo cabe e os alvos têm pelo menos 40 px': async () => {
    const page = await open({ width: 360, height: 640 }, async () => window.draft.addFiles([await window.make.jpeg(600, 900, 1)]), { hasTouch: true, isMobile: true })
    await openEditor(page)
    for (const tool of ['Recortar e girar', 'Desenhar']) {
      await button(page, tool).tap()
      const boxes = await dialog(page).evaluate((d) => {
        const small = [...d.querySelectorAll('button')].filter((b) => Math.min(b.offsetWidth, b.offsetHeight) < 40).map((b) => b.ariaLabel ?? b.textContent)
        return { small, wide: d.scrollWidth > d.clientWidth }
      })
      assert.deepEqual(boxes, { small: [], wide: false })
      for (const name of ['Fechar', 'Desenhar', 'Concluir']) {
        const box = await button(page, name).boundingBox()
        assert.ok(box.x >= 0 && box.x + box.width <= 360 && box.y + box.height <= 640, `${name} dentro da tela`)
      }
      await shot(page, `360-${tool === 'Desenhar' ? 'risco' : 'recorte'}`)
    }
    await page.close()
  }
}

const only = process.env.SO
let failed = 0
for (const [name, run] of Object.entries(tests)) {
  if (only && !name.includes(only)) continue
  try {
    await run()
    console.log(`✓ ${name}`)
  } catch (err) {
    failed++
    console.error(`✗ ${name}\n${err.stack}`)
  }
}
await browser.close()
await server.close()
process.exit(failed ? 1 : 0)
