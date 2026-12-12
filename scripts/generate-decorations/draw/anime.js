import {
  CX, CY, TAU, pt, hexToRgba, taperedArc, glowOrb, star4, starFlare,
  drawRing, drawHeart, drawKatana
} from './core.js'
import { drawRealFlames } from './flames.js'
import { drawLightning } from './energy.js'
import { drawAnimeWearables } from './anime_wearables.js'
import {
  drawFullStrawHat, drawKonohaHeadband, drawBleachMaskAndZangetsu,
  drawTomoe, drawGoGlyph, drawAnimeShyHand
} from './anime_symbols.js'
import { drawAnimeGear } from './anime_gear.js'
import { drawAnimeCharsA } from './anime_chars_a.js'
import { drawAnimeCharsB } from './anime_chars_b.js'
import { drawAnimeRework } from './anime_rework.js'
import { drawAnimeLegendsRework } from './anime_legends_rework.js'
import { drawPokemonDecor } from './anime_pokemon.js'

const WEARABLE_MOTIFS = new Set([
  'naruto_cabelo', 'goku_cabelo_ssj', 'goku_cabelo_base', 'luffy_gear5',
  'chopper_chapeu', 'law_chapeu', 'ace_chapeu', 'gojo_venda', 'sukuna_marcas'
])

const GEAR_MOTIFS = new Set([
  'akatsuki_nuvens', 'sharingan_anel', 'tanjiro_brincos', 'nezuko_bambu',
  'zenitsu_trovao', 'eva_unidade01', 'sailor_tiara', 'dragon_esferas'
])

const CHARS_A_MOTIFS = new Set([
  'sanji_diable', 'frieren_cajado', 'rengoku_chamas',
  'kakashi_anbu', 'levi_tropa', 'denji_serra'
])

const CHARS_B_MOTIFS = new Set([
  'killua_relampago', 'jotaro_corrente', 'shinobu_borboleta',
  'guts_marca', 'edward_alquimista', 'saitama_heroi'
])

function drawLegends(ctx, preset, phase, rng) {
  if (WEARABLE_MOTIFS.has(preset.motif)) return drawAnimeWearables(ctx, preset, phase, rng)
  if (GEAR_MOTIFS.has(preset.motif)) return drawAnimeGear(ctx, preset, phase, rng)
  if (CHARS_A_MOTIFS.has(preset.motif)) return drawAnimeCharsA(ctx, preset, phase, rng)
  if (CHARS_B_MOTIFS.has(preset.motif)) return drawAnimeCharsB(ctx, preset, phase, rng)
  if (drawAnimeLegendsRework(ctx, preset, phase)) return
  if (drawPokemonDecor(ctx, preset, phase)) return

  const [c1, c2, c3] = preset.colors
  switch (preset.motif) {
    case 'luffy_gear': {
      // Chapéu de palha fiel pousado na cabeça sem contorno ou raios em volta do avatar
      drawFullStrawHat(ctx, 37 + Math.sin(phase) * 1.4, -0.03, phase)
      return
    }
    case 'naruto_kurama': {
      drawRealFlames(ctx, { colors: [c1, '#ea580c', c2] }, phase, rng)
      for (const side of [-1, 1]) {
        ctx.save()
        ctx.translate(CX + side * 52, 26)
        ctx.rotate(side * 0.42)
        ctx.fillStyle = c1
        ctx.shadowColor = c2
        ctx.shadowBlur = 12
        ctx.beginPath()
        ctx.moveTo(-17, 16)
        ctx.lineTo(0, -28)
        ctx.lineTo(17, 16)
        ctx.closePath()
        ctx.fill()
        ctx.restore()
      }
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * 0.08 + (i / 8) * Math.PI * 0.84
        const sway = Math.sin(phase * 2 + i * 0.8) * 0.08
        const [bx, by] = pt(a, 94)
        const [tx, ty] = pt(a + sway, 120 - Math.abs(i - 4))
        ctx.strokeStyle = i % 2 === 0 ? c1 : c3
        ctx.lineWidth = 7.5
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(bx, by)
        ctx.quadraticCurveTo(bx + Math.cos(a + 0.3) * 14, by + Math.sin(a + 0.3) * 14, tx, ty)
        ctx.stroke()
      }
      return
    }
    case 'zoro_swords': {
      drawRing(ctx, 96, 11, c1, 0.94, 16)
      // Faixa haramaki verde-musgo canelada na metade inferior
      ctx.save()
      ctx.strokeStyle = '#15803d'
      ctx.lineWidth = 14
      ctx.beginPath()
      ctx.arc(CX, CY, 96, Math.PI * 0.2, Math.PI * 0.8)
      ctx.stroke()
      ctx.strokeStyle = '#14532d'
      ctx.lineWidth = 2.2
      for (const rOff of [-3.5, 0, 3.5]) {
        ctx.beginPath()
        ctx.arc(CX, CY, 96 + rOff, Math.PI * 0.24, Math.PI * 0.76)
        ctx.stroke()
      }
      ctx.restore()
      for (let i = 0; i < 5; i++) {
        taperedArc(ctx, (i * TAU) / 5 + phase, 1.45, 99, 19, hexToRgba(c1, 0.85), c3, 14)
      }
      // Bandana verde escura do Zoro na testa + 3 brincos dourados pendentes grandes à esquerda
      ctx.strokeStyle = '#14532d'
      ctx.lineWidth = 14
      ctx.beginPath()
      ctx.arc(CX, CY, 96, Math.PI * 1.15, Math.PI * 1.85)
      ctx.stroke()
      for (let e = 0; e < 3; e++) {
        const ey = 109 + e * 12
        ctx.strokeStyle = '#fbbf24'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.arc(17, ey - 5, 2.8, 0, TAU)
        ctx.stroke()
        ctx.fillStyle = '#fde047'
        ctx.strokeStyle = '#78350f'
        ctx.lineWidth = 1.6
        ctx.beginPath()
        ctx.ellipse(17, ey + 2.5, 3.3, 6.2, 0, 0, TAU)
        ctx.fill()
        ctx.stroke()
        ctx.fillStyle = '#ffffff'
        ctx.beginPath()
        ctx.arc(15.8, ey + 0.5, 1, 0, TAU)
        ctx.fill()
      }
      drawKatana(ctx, 30, 46, -0.45, 90, '#f8fafc', '#ffffff', '#fbbf24', '#f8fafc')
      drawKatana(ctx, 210, 46, Math.PI + 0.45, 90, '#18181b', '#22c55e', '#a855f7', '#09090b')
      drawKatana(ctx, 48, 206, 0.1, 106, '#334155', '#4ade80', '#ef4444', '#dc2626')
      return
    }
    case 'sasuke_susanoo': {
      drawRing(ctx, 96, 12, c1, 0.94, 16)
      for (const side of [-1, 1]) {
        for (let r = 0; r < 3; r++) {
          const a = side === -1 ? Math.PI * 0.72 + r * 0.28 : -Math.PI * 0.28 + r * 0.28
          taperedArc(ctx, a, 0.55, 103 + r * 2, 16, hexToRgba(c1, 0.85), c1, 14)
        }
      }
      for (let i = 0; i < 3; i++) {
        const a = (i * TAU) / 3 + phase
        const [tx, ty] = pt(a, 100)
        drawTomoe(ctx, tx, ty, 7.5, a + Math.PI / 2, c3)
      }
      drawLightning(ctx, { colors: [c2, '#ffffff', c1] }, phase, rng)
      return
    }
    case 'ichigo_hollow':
      return drawBleachMaskAndZangetsu(ctx, preset, phase)
    case 'goku_ssj': {
      for (const [scale, col, blur] of [[1, c1, 14], [0.7, c2, 6]]) {
        const spikes = 22
        ctx.save()
        ctx.fillStyle = col
        ctx.shadowColor = c1
        ctx.shadowBlur = blur
        ctx.beginPath()
        for (let i = 0; i < spikes * 2; i++) {
          const isTip = i % 2 === 1
          const a = (i / (spikes * 2)) * TAU + (isTip ? -Math.cos((i / (spikes * 2)) * TAU) * 0.04 : 0)
          const pulse = isTip ? 11 + 6 * Math.sin(phase * 3 + i * 1.4) : 0
          const [px, py] = pt(a, isTip ? 102 + pulse * scale : 88)
          if (i === 0) ctx.moveTo(px, py)
          else ctx.lineTo(px, py)
        }
        ctx.closePath()
        ctx.fill()
        ctx.restore()
      }
      drawLightning(ctx, { colors: [c3, '#ffffff', c1] }, phase, rng)
      return
    }
    case 'gojo_purple': {
      drawRing(ctx, 96, 12, hexToRgba(c1, 0.8), 1, 16)
      const [bx, by] = pt(Math.PI + Math.sin(phase) * 0.2, 100)
      const [rx, ry] = pt(0 + Math.sin(phase) * 0.2, 100)
      glowOrb(ctx, bx, by, 23, '#ffffff', c2, 0.96)
      glowOrb(ctx, rx, ry, 23, '#ffffff', c3, 0.96)
      for (let i = 0; i < 6; i++) taperedArc(ctx, (i * TAU) / 6 + phase, 1.25, 98, 18, hexToRgba(c1, 0.85), c1, 14)
      const [vx, vy] = pt(-Math.PI / 2, 100)
      glowOrb(ctx, vx, vy, 25 + Math.sin(phase * 2) * 3, '#f3e8ff', '#7e22ce', 0.98)
      starFlare(ctx, vx, vy, 17, phase, '#e879f9', '#ffffff')
      return
    }
    case 'tanjiro_water': {
      drawRing(ctx, 96, 11, c1, 0.94, 10)
      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6 + phase
        taperedArc(ctx, a, 1.35, 99, 21, c1, c2, 12)
        taperedArc(ctx, a + 0.15, 1.0, 103, 12, c2, '#ffffff', 6)
        const [wx, wy] = pt(a + 1.25, 103)
        ctx.strokeStyle = c3
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.arc(wx, wy, 7, 0, Math.PI * 1.45)
        ctx.stroke()
      }
      return
    }
    case 'jojo_menacing': {
      drawRing(ctx, 96, 12, c1, 0.92, 16)
      taperedArc(ctx, phase, 2.3, 100, 17, hexToRgba(c2, 0.8), c1, 14)
      taperedArc(ctx, phase + Math.PI, 2.3, 100, 17, hexToRgba(c2, 0.8), c1, 14)
      const j = Math.sin(phase * 6) * 2
      drawGoGlyph(ctx, 42 + j, 46, 1.05, -0.25, c2, '#ffffff')
      drawGoGlyph(ctx, 198 - j, 52, 0.9, 0.2, c1, c3)
      drawGoGlyph(ctx, 46 + j, 194, 0.9, -0.15, c1, c3)
      drawGoGlyph(ctx, 194 - j, 190, 1.08, 0.25, c2, '#ffffff')
      return
    }
    case 'alchemy_circle': {
      drawRing(ctx, 103, 5, c2, 0.96, 12)
      drawRing(ctx, 93, 4.5, c1, 0.96, 10)
      for (let i = 0; i < 24; i++) {
        const a = (i * TAU) / 24 + phase * 0.25
        const [x1, y1] = pt(a, 91)
        const [x2, y2] = pt(a, 105)
        ctx.strokeStyle = i % 3 === 0 ? c3 : c2
        ctx.lineWidth = 2.4
        ctx.beginPath()
        ctx.moveTo(x1, y1)
        ctx.lineTo(x2, y2)
        ctx.stroke()
      }
      for (let t = 0; t < 2; t++) {
        ctx.strokeStyle = t === 0 ? c2 : c1
        ctx.lineWidth = 3.5
        ctx.beginPath()
        for (let i = 0; i <= 3; i++) {
          const [px, py] = pt(phase * (t === 0 ? 0.5 : -0.5) + t * (Math.PI / 3) + (i * TAU) / 3, 109)
          if (i === 0) ctx.moveTo(px, py)
          else ctx.lineTo(px, py)
        }
        ctx.stroke()
      }
      return
    }
    case 'manga_anger': {
      ctx.strokeStyle = c1
      ctx.lineWidth = 6
      for (let r = 0; r < 2; r++) {
        ctx.beginPath()
        ctx.arc(CX, CY, 94 + r * 6, 0.3, TAU - 0.2)
        ctx.stroke()
      }
      ctx.save()
      ctx.translate(184, 46)
      ctx.scale(1.45 + Math.sin(phase * 3) * 0.14, 1.45 + Math.sin(phase * 3) * 0.14)
      ctx.lineCap = 'round'
      for (const [col, lw] of [['#ffffff', 6.5], [c2, 3.8]]) {
        ctx.strokeStyle = col
        ctx.lineWidth = lw
        for (let i = 0; i < 4; i++) {
          ctx.save()
          ctx.rotate((i * Math.PI) / 2 + 0.35)
          ctx.beginPath()
          ctx.moveTo(3, -13)
          ctx.quadraticCurveTo(4, -4, 13, -3)
          ctx.stroke()
          ctx.restore()
        }
      }
      ctx.restore()
      ctx.save()
      ctx.translate(42, 188)
      ctx.fillStyle = '#09090b'
      ctx.beginPath()
      ctx.arc(0, 0, 20, 0, TAU)
      ctx.fill()
      ctx.fillStyle = c3
      ctx.beginPath()
      ctx.arc(0, 0, 17, 0, TAU)
      ctx.fill()
      ctx.fillStyle = '#09090b'
      ctx.fillRect(-3, -11, 6, 12)
      ctx.beginPath()
      ctx.arc(0, 8, 3, 0, TAU)
      ctx.fill()
      ctx.restore()
      return
    }
    default: {
      drawRing(ctx, 96, 6, hexToRgba(c1, 0.6), 1, 10)
      const shift = Math.sin(phase * 2) * 3.5
      for (const [dir, dx] of [[1, -25 + shift], [-1, 25 - shift]]) {
        ctx.save()
        ctx.translate(CX + dx, 204)
        ctx.scale(1.55, 1.55)
        drawAnimeShyHand(ctx, 0, 0, dir, c1, c2)
        ctx.restore()
      }
      for (const [hx, hy, hs, rot] of [[44, 58, 12, -0.3], [194, 52, 14, 0.25], [32, 136, 10, -0.2], [208, 134, 11, 0.3], [CX, 22, 13, 0]]) {
        drawHeart(ctx, hx, hy + Math.sin(phase * 2 + hx) * 4, hs, rot, c2)
      }
    }
  }
}

export function drawAnime(ctx, preset, phase, rng) {
  if (preset.category === 'lendas_anime') return drawLegends(ctx, preset, phase, rng)
  if (drawAnimeRework(ctx, preset, phase)) return
  const [c1, c2, c3] = preset.colors
  switch (preset.motif) {
    case 'spirit_wisp': {
      drawRing(ctx, 96, 8, hexToRgba(c1, 0.8), 1, 12)
      taperedArc(ctx, -Math.PI * 0.85, Math.PI * 0.85, 102, 18, hexToRgba(c1, 0.88), c1, 14)
      const [sx, sy] = pt(-0.2 + Math.sin(phase) * 0.1, 104)
      glowOrb(ctx, sx, sy, 20, '#ffffff', c1, 0.95)
      ctx.fillStyle = '#18181b'
      ctx.beginPath(); ctx.arc(sx, sy, 13, 0, TAU); ctx.fill()
      ctx.fillStyle = c3
      ctx.beginPath(); ctx.arc(sx - 4, sy - 1.5, 2.8, 0, TAU); ctx.arc(sx + 4, sy - 1.5, 2.8, 0, TAU); ctx.fill()
      return
    }
    case 'battle_aura': return drawLegends(ctx, { ...preset, motif: 'goku_ssj' }, phase, rng)
    case 'speed_lines': {
      drawRing(ctx, 95, 5, hexToRgba(c2, 0.7), 1, 8)
      for (let i = 0; i < 24; i++) {
        const a = (i * TAU) / 24 + phase * 0.25
        const [x1, y1] = pt(a, 92)
        const [x2, y2] = pt(a, 108 + ((i + Math.round(phase * 4)) % 3) * 7)
        ctx.strokeStyle = i % 3 === 0 ? c1 : i % 2 === 0 ? c2 : c3
        ctx.lineWidth = 4
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke()
      }
      return
    }
    case 'kawaii_stars':
    case 'idol_sparkle': {
      drawRing(ctx, 96, 10, c1, 0.9, 10)
      for (let i = 0; i < 10; i++) {
        const [sx, sy] = pt((i * TAU) / 10 + phase * 0.4, 102 + (i % 2) * 5)
        starFlare(ctx, sx, sy, 8.5 + (i % 3) * 3, phase + i, i % 2 ? c1 : c2, '#ffffff')
      }
      return
    }
    case 'hearts': {
      drawRing(ctx, 96, 9, c3, 0.88, 10)
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8 + phase * 0.3
        const [hx, hy] = pt(a, 103 + Math.sin(phase * 2 + i) * 3)
        drawHeart(ctx, hx, hy, 11.5, a + Math.PI / 2, i % 2 ? c1 : c2)
      }
      return
    }
    case 'magic_seal': {
      drawRing(ctx, 102, 5, c1, 0.94, 12); drawRing(ctx, 93, 4, c2, 0.94, 8)
      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6 + phase
        const [sx, sy] = pt(a, 103)
        star4(ctx, sx, sy, 9.5, a, c2, 0.96)
      }
      return
    }
    case 'katana_slash': {
      drawRing(ctx, 96, 7, c2, 0.88, 12)
      taperedArc(ctx, phase, 2.2, 99, 18, c1, c2, 16)
      taperedArc(ctx, phase + Math.PI, 2.2, 99, 18, c3, c3, 16)
      return
    }
    case 'kitsune': {
      drawRing(ctx, 96, 11, c2, 0.94, 8)
      ctx.save()
      ctx.translate(182, 46); ctx.rotate(0.35)
      ctx.fillStyle = c1
      ctx.beginPath()
      ctx.moveTo(-20, -7); ctx.lineTo(-13, -30); ctx.lineTo(-2, -12); ctx.lineTo(2, -12)
      ctx.lineTo(13, -30); ctx.lineTo(20, -7); ctx.quadraticCurveTo(0, 27, -20, -7)
      ctx.fill()
      ctx.fillStyle = c2; ctx.fillRect(-13, -5, 8, 4); ctx.fillRect(5, -5, 8, 4)
      ctx.restore()
      return
    }
    case 'ninja_tools': {
      drawRing(ctx, 96, 11, c2, 0.94, 6)
      for (let i = 0; i < 4; i++) {
        const a = (i * TAU) / 4 + 0.4
        const [sx, sy] = pt(a, 103)
        star4(ctx, sx, sy, 15, a, c1, 0.98)
        ctx.fillStyle = '#09090b'; ctx.beginPath(); ctx.arc(sx, sy, 3.2, 0, TAU); ctx.fill()
      }
      return
    }
    default: return drawKonohaHeadband(ctx, 36, '#1e3a8a', false, phase)
  }
}
