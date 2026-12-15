import { beforeEach, describe, expect, it, vi } from 'vitest'

// Sem DOM no vitest: localStorage, matchMedia e o <html> são de mentira.

function memoryStorage(): Storage {
  const data = new Map<string, string>()
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
    clear: () => data.clear(),
    key: (i) => [...data.keys()][i] ?? null,
    get length() {
      return data.size
    }
  }
}

let systemDark = true
let moreContrast = false
let mediaListener: (() => void) | null = null
let storageListener: ((e: { key: string; newValue: string | null }) => void) | null = null
let focusListener: (() => void) | null = null
const titleBar = vi.fn()
const meta = { setAttribute: vi.fn() }
const root = { dataset: {} as Record<string, string> }

/** Cores que o CSS daria a cada tema (só as que o store lê). */
const COLORS: Record<string, Record<string, string>> = {
  'discord-dark': { '--bg-app': '#121214', '--interactive-normal': '#96979e' },
  'discord-light': { '--bg-app': '#f3f3f4', '--interactive-normal': '#595a63' },
  midnight: { '--bg-app': '#0b1220', '--interactive-normal': '#b6c2d3' },
  'custom-red1': { '--bg-app': '#190606', '--interactive-normal': '#d9bcbc' },
  natal: { '--bg-app': '#06100d', '--interactive-normal': '#adbdb5' }
}

const RED = {
  id: 'red1',
  name: 'Vermelho',
  accent: '#e11d48',
  background: '#2a0a0a',
  sidebar: '#1f0707',
  card: '#3b0d0d',
  text: '#ffffff',
  glow: ''
}
const LIGHT = { ...RED, id: 'luz1', background: '#ffffff', sidebar: '#fff1f2', card: '#ffffff', text: '#1f1f1f' }

beforeEach(() => {
  vi.resetModules()
  systemDark = true
  moreContrast = false
  mediaListener = null
  storageListener = null
  focusListener = null
  titleBar.mockClear()
  meta.setAttribute.mockClear()
  root.dataset = {}
  globalThis.localStorage = memoryStorage()
  vi.stubGlobal('document', {
    documentElement: root,
    querySelector: (sel: string) => (sel === 'meta[name="theme-color"]' ? meta : null)
  })
  vi.stubGlobal('getComputedStyle', () => ({
    getPropertyValue: (name: string) => ` ${COLORS[root.dataset.theme]?.[name] ?? ''}`
  }))
  vi.stubGlobal('window', {
    matchMedia: (query: string) => ({
      get matches() {
        return query.includes('prefers-contrast') ? moreContrast : systemDark
      },
      addEventListener: (_: string, cb: () => void) => (mediaListener = cb)
    }),
    addEventListener: (type: string, cb: typeof storageListener) => {
      if (type === 'storage') storageListener = cb
      if (type === 'focus') focusListener = cb as unknown as () => void
    },
    api: { windowTheme: { setTitleBarColors: titleBar } }
  })
})

async function load(): Promise<typeof import('./themeStore')> {
  return import('./themeStore')
}

describe('themeStore', () => {
  it('sem nada salvo começa no Discord Escuro e pinta o documento', async () => {
    const { startThemeSync, useThemeStore } = await load()
    startThemeSync()
    expect(useThemeStore.getState()).toMatchObject({
      preference: 'discord-dark',
      theme: 'discord-dark'
    })
    expect(root.dataset.theme).toBe('discord-dark')
    expect(meta.setAttribute).toHaveBeenCalledWith('content', '#121214')
    expect(titleBar).toHaveBeenCalledWith({ color: '#121214', symbolColor: '#96979e' })
  })

  it('aplica o tema salvo já no início', async () => {
    localStorage.setItem('concord:theme', 'midnight')
    const { startThemeSync } = await load()
    startThemeSync()
    expect(root.dataset.theme).toBe('midnight')
  })

  it('trocar aplica na hora e salva', async () => {
    const { startThemeSync, useThemeStore } = await load()
    startThemeSync()
    useThemeStore.getState().setPreference('discord-light')
    expect(root.dataset.theme).toBe('discord-light')
    expect(localStorage.getItem('concord:theme')).toBe('discord-light')
    expect(titleBar).toHaveBeenLastCalledWith({ color: '#f3f3f4', symbolColor: '#595a63' })
  })

  it('"Seguir o sistema" acompanha a troca de claro/escuro do sistema', async () => {
    const { startThemeSync, useThemeStore } = await load()
    startThemeSync()
    useThemeStore.getState().setPreference('system')
    expect(useThemeStore.getState().theme).toBe('discord-dark')
    systemDark = false
    mediaListener?.()
    expect(useThemeStore.getState().theme).toBe('discord-light')
    expect(root.dataset.theme).toBe('discord-light')
  })

  it('com tema fixo, mudar o sistema não mexe', async () => {
    const { startThemeSync, useThemeStore } = await load()
    startThemeSync()
    useThemeStore.getState().setPreference('midnight')
    systemDark = false
    mediaListener?.()
    expect(root.dataset.theme).toBe('midnight')
  })

  it('outra janela (overlay ↔ app) trocou: acompanha', async () => {
    const { startThemeSync, useThemeStore } = await load()
    startThemeSync({ titleBar: false })
    storageListener?.({ key: 'concord:theme', newValue: 'midnight' })
    expect(useThemeStore.getState().preference).toBe('midnight')
    expect(root.dataset.theme).toBe('midnight')
    // O overlay não tem barra de título.
    expect(titleBar).not.toHaveBeenCalled()
    storageListener?.({ key: 'outra-coisa', newValue: 'forest' })
    expect(root.dataset.theme).toBe('midnight')
  })

  it('tema próprio salvo vale no início e marca claro/escuro (data-scheme)', async () => {
    localStorage.setItem('concord:custom-themes', JSON.stringify([RED, LIGHT]))
    localStorage.setItem('concord:theme', 'custom-red1')
    const { startThemeSync, useThemeStore } = await load()
    startThemeSync()
    expect(root.dataset.theme).toBe('custom-red1')
    expect(root.dataset.scheme).toBe('dark')
    expect(titleBar).toHaveBeenCalledWith({ color: '#190606', symbolColor: '#d9bcbc' })
    useThemeStore.getState().setPreference('custom-luz1')
    expect(root.dataset.scheme).toBe('light')
    useThemeStore.getState().setPreference('discord-light')
    expect(root.dataset.scheme).toBe('light')
  })

  it('tema próprio que não existe aqui cai no padrão, mas a escolha fica', async () => {
    localStorage.setItem('concord:theme', 'custom-sumiu')
    const { startThemeSync, useThemeStore } = await load()
    startThemeSync()
    expect(useThemeStore.getState()).toMatchObject({ preference: 'custom-sumiu', theme: 'discord-dark' })
    expect(root.dataset.theme).toBe('discord-dark')
  })

  it('refreshTheme repinta a barra mesmo sem trocar de tema (tema próprio editado)', async () => {
    localStorage.setItem('concord:custom-themes', JSON.stringify([RED]))
    localStorage.setItem('concord:theme', 'custom-red1')
    const { startThemeSync, refreshTheme } = await load()
    startThemeSync()
    titleBar.mockClear()
    refreshTheme()
    expect(titleBar).toHaveBeenCalledTimes(1)
  })

  it('prévia do editor: o documento mostra o rascunho até ela acabar, mesmo se a escolha mudar', async () => {
    const { startThemeSync, setThemePreview, useThemeStore } = await load()
    startThemeSync()
    useThemeStore.getState().setPreference('midnight')
    setThemePreview({ key: 'custom-draft', scheme: 'light' })
    expect(root.dataset.theme).toBe('custom-draft')
    expect(root.dataset.scheme).toBe('light')
    storageListener?.({ key: 'concord:theme', newValue: 'forest' })
    expect(useThemeStore.getState().preference).toBe('forest')
    expect(root.dataset.theme).toBe('custom-draft')
    setThemePreview(null)
    expect(root.dataset.theme).toBe('forest')
    expect(root.dataset.scheme).toBe('dark')
  })
})

// A temporada de Natal entra por cima da escolha salva (features/seasonal, ADR
// 0101): o tema em vigor vira "natal", mas o concord:theme nunca é regravado por
// causa dela. Sem relógio (o padrão dos testes) a camada não existe.
describe('themeStore com a camada de Natal', () => {
  const NATAL_KEY = 'salinha.natal.2026'
  let today = new Date(2026, 11, 20, 15)

  async function loadInSeason(): Promise<typeof import('./themeStore')> {
    today = new Date(2026, 11, 20, 15)
    const { setSeasonClock } = await import('../../seasonal/lib/natalSeason')
    setSeasonClock(() => today)
    return load()
  }

  it('liga o Natal sem tocar na escolha salva, e desabilitar devolve o tema próprio', async () => {
    localStorage.setItem('concord:custom-themes', JSON.stringify([RED]))
    localStorage.setItem('concord:theme', 'custom-red1')
    const { startThemeSync, useThemeStore, dismissSeasonalTheme } = await loadInSeason()
    startThemeSync()
    expect(useThemeStore.getState()).toMatchObject({ theme: 'natal', preference: 'natal', seasonal: true })
    expect(root.dataset.theme).toBe('natal')
    expect(root.dataset.scheme).toBe('dark')
    expect(localStorage.getItem('concord:theme')).toBe('custom-red1')

    dismissSeasonalTheme()
    expect(useThemeStore.getState()).toMatchObject({
      theme: 'custom-red1',
      preference: 'custom-red1',
      seasonal: false
    })
    expect(root.dataset.theme).toBe('custom-red1')
    expect(titleBar).toHaveBeenLastCalledWith({ color: '#190606', symbolColor: '#d9bcbc' })
    expect(localStorage.getItem('concord:theme')).toBe('custom-red1')
  })

  it('quem seguia o sistema volta a seguir o sistema', async () => {
    localStorage.setItem('concord:theme', 'system')
    systemDark = false
    const { startThemeSync, useThemeStore, dismissSeasonalTheme } = await loadInSeason()
    startThemeSync()
    expect(useThemeStore.getState().theme).toBe('natal')
    dismissSeasonalTheme()
    expect(useThemeStore.getState()).toMatchObject({ theme: 'discord-light', preference: 'system' })
    systemDark = true
    mediaListener?.()
    expect(useThemeStore.getState().theme).toBe('discord-dark')
  })

  it('quem nunca escolheu tema volta para o padrão, sem nada gravado no lugar', async () => {
    const { startThemeSync, useThemeStore, dismissSeasonalTheme } = await loadInSeason()
    startThemeSync()
    expect(root.dataset.theme).toBe('natal')
    dismissSeasonalTheme()
    expect(useThemeStore.getState()).toMatchObject({ theme: 'discord-dark', preference: 'discord-dark' })
    expect(localStorage.getItem('concord:theme')).toBeNull()
  })

  it('escolher outro tema na Aparência desliga a camada', async () => {
    const { startThemeSync, useThemeStore } = await loadInSeason()
    startThemeSync()
    useThemeStore.getState().setPreference('midnight')
    expect(useThemeStore.getState()).toMatchObject({ theme: 'midnight', preference: 'midnight', seasonal: false })
    expect(root.dataset.theme).toBe('midnight')
    expect(JSON.parse(localStorage.getItem(NATAL_KEY)!).layer).toBe(false)
  })

  it('na temporada, escolher Natal depois de desabilitar religa a camada: a escolha salva continua guardada', async () => {
    localStorage.setItem('concord:custom-themes', JSON.stringify([RED]))
    localStorage.setItem('concord:theme', 'custom-red1')
    const { startThemeSync, useThemeStore, dismissSeasonalTheme } = await loadInSeason()
    startThemeSync()
    dismissSeasonalTheme()
    useThemeStore.getState().setPreference('natal')
    expect(useThemeStore.getState()).toMatchObject({ theme: 'natal', preference: 'natal', seasonal: true })
    expect(localStorage.getItem('concord:theme')).toBe('custom-red1')
    expect(JSON.parse(localStorage.getItem(NATAL_KEY)!).layer).toBe(true)
    // E continua saindo sozinho em janeiro, como o modal promete.
    today = new Date(2027, 0, 6)
    focusListener?.()
    expect(useThemeStore.getState()).toMatchObject({ theme: 'custom-red1', preference: 'custom-red1', seasonal: false })
  })

  it('fora da temporada não dá para escolher Natal: a escolha salva fica como estava', async () => {
    localStorage.setItem('concord:theme', 'midnight')
    const { startThemeSync, useThemeStore } = await loadInSeason()
    today = new Date(2027, 1, 10)
    startThemeSync()
    expect(useThemeStore.getState().natalAvailable).toBe(false)
    useThemeStore.getState().setPreference('natal')
    expect(localStorage.getItem('concord:theme')).toBe('midnight')
    expect(useThemeStore.getState()).toMatchObject({ theme: 'midnight', preference: 'midnight', seasonal: false })
  })

  it('"Natal" gravado como escolha numa versão antiga: depois da temporada vale o tema padrão', async () => {
    localStorage.setItem('concord:theme', 'natal')
    const { startThemeSync, useThemeStore } = await loadInSeason()
    today = new Date(2027, 0, 6)
    startThemeSync()
    expect(useThemeStore.getState()).toMatchObject({
      theme: 'discord-dark',
      preference: 'discord-dark',
      seasonal: false,
      natalAvailable: false
    })
    expect(root.dataset.theme).toBe('discord-dark')
  })

  it('na temporada o Natal está na lista; em 6 de janeiro sai', async () => {
    const { startThemeSync, useThemeStore } = await loadInSeason()
    startThemeSync()
    expect(useThemeStore.getState().natalAvailable).toBe(true)
    today = new Date(2027, 0, 5, 23, 59)
    focusListener?.()
    expect(useThemeStore.getState()).toMatchObject({ theme: 'natal', natalAvailable: true })
    today = new Date(2027, 0, 6)
    focusListener?.()
    expect(useThemeStore.getState()).toMatchObject({ theme: 'discord-dark', natalAvailable: false, seasonal: false })
  })

  it('quem escolheu Alto contraste não recebe o Natal sozinho', async () => {
    localStorage.setItem('concord:theme', 'high-contrast')
    const { startThemeSync, useThemeStore } = await loadInSeason()
    startThemeSync()
    expect(useThemeStore.getState()).toMatchObject({
      theme: 'high-contrast',
      preference: 'high-contrast',
      seasonal: false
    })
    expect(root.dataset.theme).toBe('high-contrast')
  })

  it('quem pede mais contraste ao sistema não recebe o Natal sozinho', async () => {
    localStorage.setItem('concord:theme', 'midnight')
    moreContrast = true
    const { startThemeSync, useThemeStore } = await loadInSeason()
    startThemeSync()
    expect(useThemeStore.getState()).toMatchObject({ theme: 'midnight', seasonal: false })
  })

  it('no Alto contraste, escolher Natal à mão liga o Natal sem trocar a escolha salva, e ele sai sozinho', async () => {
    localStorage.setItem('concord:theme', 'high-contrast')
    const { startThemeSync, useThemeStore, dismissSeasonalTheme } = await loadInSeason()
    startThemeSync()
    useThemeStore.getState().setPreference('natal')
    expect(localStorage.getItem('concord:theme')).toBe('high-contrast')
    expect(useThemeStore.getState()).toMatchObject({ theme: 'natal', preference: 'natal', seasonal: true })
    // "Voltar para o meu tema" devolve o Alto contraste e não religa sozinho depois.
    dismissSeasonalTheme()
    expect(useThemeStore.getState()).toMatchObject({ theme: 'high-contrast', seasonal: false })
    useThemeStore.getState().setPreference('natal')
    today = new Date(2027, 0, 6)
    focusListener?.()
    expect(useThemeStore.getState()).toMatchObject({ theme: 'high-contrast', preference: 'high-contrast' })
  })

  it('tema próprio que ainda não carregou: cai no padrão e volta quando a lista chega', async () => {
    localStorage.setItem('concord:theme', 'custom-red1')
    const { startThemeSync, useThemeStore, dismissSeasonalTheme, refreshTheme } = await loadInSeason()
    startThemeSync()
    dismissSeasonalTheme()
    expect(useThemeStore.getState()).toMatchObject({ theme: 'discord-dark', preference: 'custom-red1' })
    localStorage.setItem('concord:custom-themes', JSON.stringify([RED]))
    const { useCustomThemesStore } = await import('../../appearance/store/customThemesStore')
    useCustomThemesStore.getState().rehydrate()
    refreshTheme()
    expect(useThemeStore.getState().theme).toBe('custom-red1')
    expect(root.dataset.theme).toBe('custom-red1')
  })

  it('refreshTheme com a camada ligada continua no Natal', async () => {
    localStorage.setItem('concord:theme', 'midnight')
    const { startThemeSync, useThemeStore, refreshTheme } = await loadInSeason()
    startThemeSync()
    refreshTheme()
    expect(useThemeStore.getState()).toMatchObject({ theme: 'natal', seasonal: true })
    expect(localStorage.getItem('concord:theme')).toBe('midnight')
  })

  it('outra janela desabilitou: esta volta para o tema salvo', async () => {
    localStorage.setItem('concord:theme', 'midnight')
    const { startThemeSync, useThemeStore } = await loadInSeason()
    startThemeSync()
    localStorage.setItem(NATAL_KEY, JSON.stringify({ layer: false }))
    storageListener?.({ key: NATAL_KEY, newValue: localStorage.getItem(NATAL_KEY) })
    expect(useThemeStore.getState()).toMatchObject({ theme: 'midnight', preference: 'midnight', seasonal: false })
    expect(root.dataset.theme).toBe('midnight')
  })

  it('outra janela trocou de tema com a camada ligada: a escolha nova fica guardada por baixo', async () => {
    const { startThemeSync, useThemeStore, dismissSeasonalTheme } = await loadInSeason()
    startThemeSync()
    storageListener?.({ key: 'concord:theme', newValue: 'forest' })
    expect(useThemeStore.getState().theme).toBe('natal')
    dismissSeasonalTheme()
    expect(useThemeStore.getState().theme).toBe('forest')
  })

  it('a temporada acabou com o app aberto: no foco seguinte volta o tema salvo, sem gravar nada', async () => {
    localStorage.setItem('concord:theme', 'midnight')
    const { startThemeSync, useThemeStore } = await loadInSeason()
    startThemeSync()
    expect(root.dataset.theme).toBe('natal')
    today = new Date(2027, 0, 6, 9)
    focusListener?.()
    expect(useThemeStore.getState()).toMatchObject({ theme: 'midnight', preference: 'midnight', seasonal: false })
    expect(root.dataset.theme).toBe('midnight')
    expect(localStorage.getItem('concord:theme')).toBe('midnight')
    expect(localStorage.getItem(NATAL_KEY)).toBeNull()
  })

  it('a temporada acaba com o app aberto e em foco: o tema da pessoa volta na virada, sem esperar nada', async () => {
    vi.useFakeTimers()
    try {
      localStorage.setItem('concord:theme', 'midnight')
      const { startThemeSync, useThemeStore } = await loadInSeason()
      today = new Date(2027, 0, 5, 23, 59, 0)
      startThemeSync()
      expect(useThemeStore.getState().theme).toBe('natal')
      vi.advanceTimersByTime(59_000)
      expect(useThemeStore.getState().theme).toBe('natal')
      today = new Date(2027, 0, 6, 0, 0, 1)
      vi.advanceTimersByTime(2_000)
      expect(useThemeStore.getState()).toMatchObject({ theme: 'midnight', seasonal: false, natalAvailable: false })
      expect(root.dataset.theme).toBe('midnight')
    } finally {
      vi.useRealTimers()
    }
  })

  it('"Natal" gravado por quem pede mais contraste: depois da temporada volta para o Alto contraste', async () => {
    localStorage.setItem('concord:theme', 'natal')
    moreContrast = true
    const { startThemeSync, useThemeStore } = await loadInSeason()
    today = new Date(2027, 0, 6)
    startThemeSync()
    expect(useThemeStore.getState()).toMatchObject({ theme: 'high-contrast', preference: 'high-contrast' })
  })

  it('prévia do editor continua por cima da camada', async () => {
    const { startThemeSync, setThemePreview } = await loadInSeason()
    startThemeSync()
    setThemePreview({ key: 'custom-draft', scheme: 'light' })
    expect(root.dataset.theme).toBe('custom-draft')
    setThemePreview(null)
    expect(root.dataset.theme).toBe('natal')
  })
})
