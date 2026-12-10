import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'
import { createRequire } from 'node:module'
import { PRESETS } from './catalog.mjs'
import { muxAnimatedWebP } from './webpMux.mjs'

const require = createRequire(import.meta.url)
const { chromium } = require('../../frontend/node_modules/playwright')

const SCRIPT_DIR = resolve(import.meta.dirname)
const OUT_DIR = resolve(SCRIPT_DIR, '../../backend/assets/decorations')
const FRAMES = 12
const DURATION_MS = 90 // 12 * 90ms = 1.08s loop perfeito (~11.1 fps)

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8'
}

function findBrowserExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium'
  ].filter(Boolean)
  for (const path of candidates) {
    if (existsSync(path)) return path
  }
  return undefined
}

function startStaticServer() {
  return new Promise((resolvePromise) => {
    const server = createServer((req, res) => {
      const cleanPath = (req.url || '/').split('?')[0]
      const rel = cleanPath === '/' ? 'renderer.html' : cleanPath.replace(/^\/+/, '')
      if (rel.includes('..')) {
        res.writeHead(403).end()
        return
      }
      const full = join(SCRIPT_DIR, rel)
      if (!existsSync(full)) {
        res.writeHead(404).end()
        return
      }
      res.writeHead(200, { 'Content-Type': MIME[extname(full)] || 'application/octet-stream' })
      res.end(readFileSync(full))
    })
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address()
      resolvePromise({ server, url: `http://127.0.0.1:${addr.port}/renderer.html` })
    })
  })
}

function decodeDataUrl(dataUrl) {
  const idx = dataUrl.indexOf(',')
  if (idx === -1) throw new Error('Data URL inválida')
  return Buffer.from(dataUrl.slice(idx + 1), 'base64')
}

function verifyWebPFile(path, maxBytes) {
  const buf = readFileSync(path)
  if (buf.length < 16 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') {
    throw new Error(`Cabeçalho WebP inválido: ${path}`)
  }
  if (buf.length > maxBytes) {
    throw new Error(`Arquivo acima do teto (${buf.length} > ${maxBytes}): ${path}`)
  }
  return buf.length
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true })
  const executablePath = findBrowserExecutable()
  const { server, url } = await startStaticServer()
  const browser = await chromium.launch({
    ...(executablePath ? { executablePath } : {}),
    headless: true
  })

  let totalBytes = 0
  let animCount = 0
  let staticCount = 0

  try {
    const page = await browser.newPage()
    await page.goto(url, { waitUntil: 'networkidle' })

    const targetIds = process.env.ONLY_IDS
      ? new Set(process.env.ONLY_IDS.split(',').map((s) => s.trim()).filter(Boolean))
      : null
    const list = targetIds ? PRESETS.filter((p) => targetIds.has(p.id)) : PRESETS

    for (const preset of list) {
      if (preset.animated) {
        let animatedWebP = null
        let stillBuf = null
        for (const q of [0.76, 0.58, 0.42, 0.26, 0.16]) {
          const frameBufs = []
          for (let i = 0; i < FRAMES; i++) {
            const t = i / FRAMES
            const { dataUrl, centerAlpha } = await page.evaluate(
              ({ p, frameT, quality }) => window.renderPresetFrame(p, frameT, quality),
              { p: preset, frameT: t, quality: q }
            )
            if (centerAlpha !== 0) {
              throw new Error(`Centro não transparente em ${preset.id} (alpha=${centerAlpha})`)
            }
            const buf = decodeDataUrl(dataUrl)
            frameBufs.push(buf)
            if (!stillBuf && i === 3) stillBuf = buf
          }
          animatedWebP = muxAnimatedWebP(frameBufs, { width: 240, height: 240, durationMs: DURATION_MS })
          if (animatedWebP.length <= 120 * 1024) break
        }

        const animPath = join(OUT_DIR, `${preset.id}.webp`)
        const stillPath = join(OUT_DIR, `${preset.id}-still.webp`)
        writeFileSync(animPath, animatedWebP)
        writeFileSync(stillPath, stillBuf)
        totalBytes += verifyWebPFile(animPath, 260 * 1024)
        totalBytes += verifyWebPFile(stillPath, 40 * 1024)
        animCount++
      } else {
        const { dataUrl, centerAlpha } = await page.evaluate(
          ({ p }) => window.renderPresetFrame(p, 0, 0.88),
          { p: preset }
        )
        if (centerAlpha !== 0) {
          throw new Error(`Centro não transparente em ${preset.id} (alpha=${centerAlpha})`)
        }
        const outPath = join(OUT_DIR, `${preset.id}.webp`)
        writeFileSync(outPath, decodeDataUrl(dataUrl))
        totalBytes += verifyWebPFile(outPath, 35 * 1024)
        staticCount++
      }
    }

    // Valida que o Chromium decodifica tanto um animado quanto um estático gerados
    const sampleAnim = readFileSync(join(OUT_DIR, 'fumaca_neon.webp')).toString('base64')
    const decoded = await page.evaluate(async (b64) => {
      const img = new Image()
      img.src = `data:image/webp;base64,${b64}`
      await img.decode()
      return { w: img.naturalWidth, h: img.naturalHeight }
    }, sampleAnim)
    if (decoded.w !== 240 || decoded.h !== 240) {
      throw new Error(`Decodificação falhou no Chromium: ${JSON.stringify(decoded)}`)
    }

    const files = animCount * 2 + staticCount
    console.log(
      `Geradas ${PRESETS.length} molduras (${animCount} animadas + ${staticCount} estáticas = ${files} arquivos, ${(
        totalBytes /
        (1024 * 1024)
      ).toFixed(2)} MB total)`
    )
    console.log(`Decodificação Chromium OK: ${decoded.w}x${decoded.h}`)

    const writeShowcase = async (showcasePath, pickIds) => {
      if (!showcasePath) return
      const pngBase64 = await page.evaluate(async (items) => {
        const rows = Math.ceil(items.length / 6)
        const c = document.createElement('canvas')
        c.width = 6 * 148 + 20
        c.height = rows * 166 + 20
        const g = c.getContext('2d')
        g.fillStyle = '#1e1f22'
        g.fillRect(0, 0, c.width, c.height)
        for (let i = 0; i < items.length; i++) {
          const col = i % 6
          const row = Math.floor(i / 6)
          const x = 10 + col * 148
          const y = 10 + row * 166
          g.fillStyle = '#2b2d31'
          g.beginPath()
          g.roundRect(x + 4, y + 4, 140, 158, 10)
          g.fill()
          const acx = x + 74
          const acy = y + 72
          const ag = g.createLinearGradient(acx - 45, acy - 45, acx + 45, acy + 45)
          ag.addColorStop(0, '#4752c4')
          ag.addColorStop(1, '#232428')
          g.fillStyle = ag
          g.beginPath()
          g.arc(acx, acy, 48, 0, Math.PI * 2)
          g.fill()
          const img = new Image()
          img.src = `data:image/webp;base64,${items[i].b64}`
          await img.decode()
          g.drawImage(img, acx - 60, acy - 60, 120, 120)
          g.fillStyle = '#f2f3f5'
          g.font = 'bold 11px sans-serif'
          g.textAlign = 'center'
          g.fillText(items[i].name, acx, y + 146)
        }
        return c.toDataURL('image/png').split(',')[1]
      }, pickIds.map((id) => {
        const p = PRESETS.find((x) => x.id === id)
        const file = p.animated ? `${id}-still.webp` : `${id}.webp`
        return { id, name: p.name, b64: readFileSync(join(OUT_DIR, file)).toString('base64') }
      }))
      writeFileSync(showcasePath, Buffer.from(pngBase64, 'base64'))
      console.log(`Showcase salvo em ${showcasePath}`)
    }

    await writeShowcase(process.env.SHOWCASE_OUT, [
      'chamas_azuis', 'fogo_vivo', 'chamas_violeta', 'fumaca_neon', 'portal_galactico', 'devaneios_coloridos',
      'valsa_borboletas', 'macacao_panda', 'gato_preto', 'gato_branco', 'gato_rosa', 'gatinho_lua',
      'capivara_zen', 'sushi_salmao', 'lua_estrelas', 'caveiras_fumaca', 'centopeia_neon', 'headset_gamer',
      'luffy_chapeu_palha', 'naruto_nove_caudas', 'zoro_tres_espadas', 'sasuke_relampago', 'ichigo_lua_negra', 'goku_super_aura',
      'gojo_vazio_roxo', 'tanjiro_onda_agua', 'jojo_ameacador', 'alquimista_circulo', 'anime_raiva', 'anime_timido'
    ])

    await writeShowcase(process.env.ANIME_SHOWCASE_OUT, [
      'luffy_chapeu_palha', 'bandana_ninja', 'ichigo_lua_negra', 'zoro_tres_espadas', 'sasuke_relampago', 'naruto_nove_caudas',
      'naruto_cabelo', 'goku_cabelo_ssj', 'goku_cabelo_base', 'akatsuki_nuvens', 'sharingan_anel', 'luffy_gear5',
      'chopper_chapeu', 'law_chapeu', 'ace_chapeu', 'gojo_venda', 'sukuna_marcas', 'tanjiro_brincos',
      'nezuko_bambu', 'zenitsu_trovao', 'pikachu_orelhas', 'eva_unidade01', 'sailor_tiara', 'dragon_esferas',
      'portal_torii', 'onda_kanagawa', 'lanternas_chochin', 'maneki_neko', 'daruma_sorte', 'leque_sensu',
      'carpas_koi', 'ramen_tigela', 'onigiri_fofo', 'guarda_chuva_wagasa', 'origami_tsuru', 'mascara_oni'
    ])

    await writeShowcase(process.env.REVIEW_SHOWCASE_OUT, [
      'luffy_chapeu_palha', 'bandana_ninja', 'chopper_chapeu', 'goku_cabelo_base', 'mascara_oni', 'maneki_neko',
      'daruma_sorte', 'ramen_tigela', 'onigiri_fofo', 'leque_sensu', 'lanternas_chochin', 'guarda_chuva_wagasa',
      'moldura_8bit_dourada', 'moedas_arcade', 'coracoes_pixel', 'fogo_pixel', 'tv_glitch', 'estrelas_16bit',
      'nuvem_pixel', 'espada_rpg', 'fita_vhs', 'controle_retro', 'terminal_verde', 'chifres_sombrios',
      'espadas_cruzadas', 'cajado_cristal', 'coroa_real', 'sushi_salmao', 'capivara_zen', 'pato_nuvem'
    ])

    await writeShowcase(process.env.CHARACTERS_SHOWCASE_OUT, [
      'tanjiro_brincos', 'sanji_diable', 'frieren_cajado', 'rengoku_chamas', 'kakashi_anbu', 'levi_tropa',
      'denji_serra', 'killua_relampago', 'jotaro_corrente', 'shinobu_borboleta', 'guts_marca', 'edward_alquimista',
      'saitama_heroi', 'luffy_chapeu_palha', 'naruto_cabelo', 'zoro_tres_espadas', 'bandana_ninja', 'ichigo_lua_negra'
    ])
    if (process.env.CRESTS_SHOWCASE_OUT) {
      await writeShowcase(process.env.CRESTS_SHOWCASE_OUT, [
        'elo_ferro', 'elo_bronze', 'elo_prata', 'elo_ouro', 'elo_platina', 'elo_esmeralda',
        'elo_diamante', 'elo_mestre', 'elo_grao_mestre', 'elo_desafiante', 'brasao_imperio_rubro', 'brasao_vazio_crescente',
        'brasao_lamina_cosmica', 'brasao_kraken_abissal', 'brasao_nevoa_arruinada', 'brasao_forja_solar', 'brasao_eclipse_lunar', 'brasao_draconico_fogo',
        'brasao_serpente_abismo', 'brasao_espectro_gelo', 'brasao_hextech', 'brasao_quimtech', 'brasao_celestial_estrela', 'brasao_rosa_cristal',
        'brasao_vazio_escarlate', 'brasao_samurai_jade', 'brasao_valquiria_luz', 'brasao_corvo_sombrio', 'brasao_tempestade_ouro', 'brasao_aco_runico'
      ])
    }

    if (process.env.CUSTOM_SHOWCASE_OUT && process.env.CUSTOM_SHOWCASE_IDS) {
      await writeShowcase(
        process.env.CUSTOM_SHOWCASE_OUT,
        process.env.CUSTOM_SHOWCASE_IDS.split(',').map((s) => s.trim()).filter(Boolean)
      )
    }

    if (process.env.FRAMES_SHOWCASE_OUT && process.env.FRAMES_SHOWCASE_ID) {
      const target = PRESETS.find((x) => x.id === process.env.FRAMES_SHOWCASE_ID)
      if (!target) throw new Error(`Preset não encontrado: ${process.env.FRAMES_SHOWCASE_ID}`)
      const frameT = [0, 0.25, 0.5, 0.75]
      const shots = []
      for (const t of frameT) {
        const { dataUrl } = await page.evaluate(
          ({ p, ft }) => window.renderPresetFrame(p, ft, 0.9),
          { p: target, ft: t }
        )
        shots.push({ name: `${target.name} (t=${t})`, b64: dataUrl.split(',')[1] })
      }
      const pngBase64 = await page.evaluate(async (items) => {
        const c = document.createElement('canvas')
        c.width = items.length * 148 + 20
        c.height = 186
        const g = c.getContext('2d')
        g.fillStyle = '#1e1f22'
        g.fillRect(0, 0, c.width, c.height)
        for (let i = 0; i < items.length; i++) {
          const x = 10 + i * 148
          const y = 10
          g.fillStyle = '#2b2d31'
          g.beginPath(); g.roundRect(x + 4, y + 4, 140, 158, 10); g.fill()
          const acx = x + 74
          const acy = y + 72
          const ag = g.createLinearGradient(acx - 45, acy - 45, acx + 45, acy + 45)
          ag.addColorStop(0, '#4752c4'); ag.addColorStop(1, '#232428')
          g.fillStyle = ag; g.beginPath(); g.arc(acx, acy, 48, 0, Math.PI * 2); g.fill()
          const img = new Image()
          img.src = `data:image/webp;base64,${items[i].b64}`
          await img.decode()
          g.drawImage(img, acx - 60, acy - 60, 120, 120)
          g.fillStyle = '#f2f3f5'; g.font = 'bold 11px sans-serif'; g.textAlign = 'center'
          g.fillText(items[i].name, acx, y + 146)
        }
        return c.toDataURL('image/png').split(',')[1]
      }, shots)
      writeFileSync(process.env.FRAMES_SHOWCASE_OUT, Buffer.from(pngBase64, 'base64'))
      console.log(`Frames showcase salvo em ${process.env.FRAMES_SHOWCASE_OUT}`)
    }
  } finally {
    await browser.close()
    server.close()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
