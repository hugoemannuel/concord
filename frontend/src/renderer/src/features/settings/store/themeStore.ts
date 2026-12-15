import { create } from 'zustand'
import { customThemeKey } from '../../appearance/lib/customThemes'
import { schemeOf } from '../../appearance/lib/palette'
import { useCustomThemesStore } from '../../appearance/store/customThemesStore'
import {
  NATAL_STORAGE_KEY,
  msUntilSeasonEnd,
  NATAL_THEME_ID,
  natalLayerOn,
  natalSeasonOpen,
  readNatalPrefs,
  writeNatalPrefs
} from '../../seasonal/lib/natalSeason'
import {
  DEFAULT_THEME,
  parseThemePreference,
  resolveTheme,
  THEME_STORAGE_KEY,
  THEMES,
  type AppliedTheme,
  type CustomThemeKey,
  type ThemePreference
} from '../lib/themes'

// Tema de cor (Configurações → Aparência). A escolha fica neste computador
// (localStorage), como as outras preferências locais; o tema em vigor vai no
// data-theme do <html>, que o assets/theme.css lê (e o <style> dos temas
// próprios, ver features/appearance). data-scheme diz se ele é claro ou escuro.
//
// Na temporada de Natal (features/seasonal, ADR 0101) o tema em vigor é "natal"
// por cima da escolha salva, que nunca é regravada por causa disso: desligar a
// camada devolve exatamente o tema que a pessoa usava.

const DARK_QUERY = '(prefers-color-scheme: dark)'
const MORE_CONTRAST_QUERY = '(prefers-contrast: more)'

function loadPreference(): ThemePreference {
  try {
    return parseThemePreference(localStorage.getItem(THEME_STORAGE_KEY))
  } catch {
    return DEFAULT_THEME
  }
}

function savePreference(pref: ThemePreference): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, pref)
  } catch {
    // Sem armazenamento: vale só até fechar o app.
  }
}

function systemPrefersDark(): boolean {
  try {
    return window.matchMedia(DARK_QUERY).matches
  } catch {
    return true
  }
}

function findCustom(key: string): { background: string } | undefined {
  return useCustomThemesStore.getState().themes.find((t) => customThemeKey(t.id) === key)
}

const hasCustom = (key: CustomThemeKey): boolean => findCustom(key) !== undefined

function resolve(pref: ThemePreference): AppliedTheme {
  return resolveTheme(pref, systemPrefersDark(), hasCustom)
}

function schemeFor(theme: AppliedTheme): 'dark' | 'light' {
  const custom = findCustom(theme)
  if (custom) return schemeOf(custom.background)
  return THEMES.find((t) => t.id === theme)?.scheme ?? 'dark'
}

/** O que o editor de tema mostra no lugar do tema escolhido (ver setThemePreview). */
export interface ThemePreview {
  key: string
  scheme: 'dark' | 'light'
}

let preview: ThemePreview | null = null

/**
 * Liga o tema no documento: atributos, cor da aba (web) e barra nativa
 * (desktop). Com a prévia do editor ligada, o documento mostra o rascunho.
 * `force` repinta mesmo sem trocar (tema próprio editado).
 */
function applyTheme(theme: AppliedTheme, paintTitleBar: boolean, force = false): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  const key = preview?.key ?? theme
  if (root.dataset.theme === key && !force) return
  root.dataset.theme = key
  root.dataset.scheme = preview?.scheme ?? schemeFor(theme)
  const style = getComputedStyle(root)
  const bg = style.getPropertyValue('--bg-app').trim()
  const symbols = style.getPropertyValue('--interactive-normal').trim()
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg)
  if (paintTitleBar) window.api?.windowTheme?.setTitleBarColors({ color: bg, symbolColor: symbols })
}

/** O que vale agora: a camada de Natal ou a escolha salva. */
interface ThemeView {
  /** O que a Aparência mostra marcado ("natal" com a camada ligada). */
  preference: ThemePreference
  /** O tema em vigor agora. */
  theme: AppliedTheme
  /** O Natal está ligado pela temporada, por cima da escolha salva. */
  seasonal: boolean
  /** Estamos na temporada: o Natal aparece na lista de temas. */
  natalAvailable: boolean
}

interface ThemeState extends ThemeView {
  /** A pessoa escolheu um tema: grava a escolha e desliga a camada de Natal (ver choseNatal). */
  setPreference: (pref: ThemePreference) => void
}

let paintTitleBar = true

/** A escolha salva da pessoa. A camada de Natal nunca mexe nela. */
let saved: ThemePreference = loadPreference()

function wantsMoreContrast(): boolean {
  try {
    return window.matchMedia(MORE_CONTRAST_QUERY).matches
  } catch {
    return false
  }
}

/**
 * A camada de Natal entra sozinha por cima da escolha salva? Não para quem
 * precisa de contraste alto (o tema "Alto contraste" ou o pedido ao sistema): o
 * Natal é translúcido sobre uma arte. Essas pessoas ainda podem escolher
 * "Natal" na Aparência (NatalPrefs.chosen).
 */
function layerFits(): boolean {
  return saved !== 'high-contrast' && !wantsMoreContrast()
}

/**
 * A escolha salva que vale. "natal" só pode estar gravado por uma versão
 * antiga do app (hoje escolher Natal liga a camada); na temporada vale como
 * está, depois dela cai no tema padrão (ou no Alto contraste, para quem pede
 * mais contraste ao sistema: naquela versão era quem tinha o Natal gravado).
 */
function savedChoice(open: boolean): ThemePreference {
  if (saved !== NATAL_THEME_ID || open) return saved
  return wantsMoreContrast() ? 'high-contrast' : DEFAULT_THEME
}

function currentView(): ThemeView {
  const natalAvailable = natalSeasonOpen()
  const choice = savedChoice(natalAvailable)
  const layer = natalLayerOn() && choice !== NATAL_THEME_ID && (readNatalPrefs().chosen || layerFits())
  if (layer) return { preference: NATAL_THEME_ID, theme: NATAL_THEME_ID, seasonal: true, natalAvailable }
  return { preference: choice, theme: resolve(choice), seasonal: false, natalAvailable }
}

/**
 * Escolher "Natal" liga a camada em vez de trocar a escolha salva: o tema de
 * antes continua guardado e o Natal sai sozinho no fim da temporada. Fora da
 * temporada não há o que ligar.
 */
function choseNatal(): void {
  if (natalSeasonOpen()) writeNatalPrefs({ layer: true, chosen: true })
}

export const useThemeStore = create<ThemeState>()(() => ({
  ...currentView(),
  setPreference: (pref) => {
    if (pref === NATAL_THEME_ID) {
      choseNatal()
    } else {
      savePreference(pref)
      saved = pref
      if (natalLayerOn()) writeNatalPrefs({ layer: false, chosen: false })
    }
    sync()
  }
}))

/** Recalcula o que vale agora e pinta o documento. */
function sync(force = false): void {
  const view = currentView()
  applyTheme(view.theme, paintTitleBar, force)
  useThemeStore.setState(view)
}

/**
 * Reaplica a escolha atual: a lista de temas próprios mudou (carregou da conta,
 * foi editada ou apagada). Repinta a barra mesmo que o tema seja o mesmo.
 */
export function refreshTheme(): void {
  sync(true)
}

/** Desliga a camada de Natal: volta a valer a escolha salva, do jeito que estava. */
export function dismissSeasonalTheme(): void {
  writeNatalPrefs({ layer: false, chosen: false })
  sync()
}

/**
 * Prévia ao vivo do editor de tema: o app inteiro passa a mostrar `next` (o
 * rascunho) sem mexer na escolha salva; null volta ao tema escolhido. Chamar de
 * novo com a mesma chave repinta a barra (as cores do rascunho mudaram).
 */
export function setThemePreview(next: ThemePreview | null): void {
  preview = next
  applyTheme(useThemeStore.getState().theme, paintTitleBar, true)
}

let started = false

/**
 * Aplica o tema salvo antes do primeiro render (sem piscar o padrão) e passa a
 * acompanhar o sistema, a temporada de Natal e as outras janelas (o overlay e
 * o app dividem o localStorage). `titleBar: false` no overlay, que não tem barra.
 */
export function startThemeSync({ titleBar = true }: { titleBar?: boolean } = {}): void {
  paintTitleBar = titleBar
  sync()
  if (started || typeof window === 'undefined') return
  started = true

  try {
    window.matchMedia(DARK_QUERY).addEventListener('change', () => {
      if (saved === 'system') sync()
    })
  } catch {
    // Sem matchMedia: "Seguir o sistema" fica no escuro.
  }

  window.addEventListener('storage', (e) => {
    if (e.key === THEME_STORAGE_KEY) saved = parseThemePreference(e.newValue)
    if (e.key === THEME_STORAGE_KEY || e.key === NATAL_STORAGE_KEY) sync()
  })
  // A temporada pode acabar com o app aberto: confere quando a janela volta e
  // na própria virada (quem deixa o app em foco a noite toda).
  window.addEventListener('focus', () => sync())
  scheduleSeasonEnd()
}

/** O setTimeout não aceita mais que ~24 dias: espera em pedaços. */
const MAX_TIMEOUT_MS = 2 ** 31 - 1

function scheduleSeasonEnd(): void {
  const left = msUntilSeasonEnd()
  if (left === null) return
  setTimeout(
    () => {
      sync()
      scheduleSeasonEnd()
    },
    Math.min(left + 1000, MAX_TIMEOUT_MS)
  )
}
