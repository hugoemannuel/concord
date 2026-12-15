import { beforeEach, describe, expect, it, vi } from 'vitest'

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

function brokenStorage(): Storage {
  const fail = (): never => {
    throw new Error('storage bloqueado')
  }
  return { ...memoryStorage(), getItem: fail, setItem: fail }
}

const load = (): Promise<typeof import('./natalSeason')> => import('./natalSeason')
const at = (date: Date) => () => date
const NATAL = new Date(2026, 11, 20, 15)

beforeEach(() => {
  vi.resetModules()
  globalThis.localStorage = memoryStorage()
})

describe('temporada de Natal 2026', () => {
  it('vai de 1º de dezembro de 2026 a 6 de janeiro de 2027, na data do aparelho', async () => {
    const { inNatalSeason } = await load()
    expect(inNatalSeason(new Date(2026, 10, 30, 23, 59))).toBe(false)
    expect(inNatalSeason(new Date(2026, 11, 1))).toBe(true)
    expect(inNatalSeason(new Date(2027, 0, 6, 23, 59))).toBe(true)
    expect(inNatalSeason(new Date(2027, 0, 7))).toBe(false)
  })

  it('não volta sozinha no ano seguinte', async () => {
    const { inNatalSeason } = await load()
    expect(inNatalSeason(new Date(2027, 11, 20))).toBe(false)
  })
})

describe('preferências do Natal', () => {
  it('lixo, vazio ou formato errado viram o padrão (tudo ligado)', async () => {
    const { parseNatalPrefs, DEFAULT_NATAL_PREFS } = await load()
    for (const raw of [null, undefined, '', 'lixo', '[]', '42', 'null']) {
      expect(parseNatalPrefs(raw), String(raw)).toEqual(DEFAULT_NATAL_PREFS)
    }
    expect(DEFAULT_NATAL_PREFS).toEqual({ layer: true, snow: true, sounds: true })
  })

  it('lê só o que veio como booleano', async () => {
    const { parseNatalPrefs } = await load()
    expect(parseNatalPrefs('{"layer":false}')).toEqual({ layer: false, snow: true, sounds: true })
    expect(parseNatalPrefs('{"layer":"não","snow":0,"sounds":false}')).toEqual({
      layer: true,
      snow: true,
      sounds: false
    })
  })

  it('gravar junta com o que já estava salvo', async () => {
    const { writeNatalPrefs, readNatalPrefs, NATAL_STORAGE_KEY } = await load()
    writeNatalPrefs({ snow: false })
    expect(writeNatalPrefs({ sounds: false })).toEqual({ layer: true, snow: false, sounds: false })
    expect(readNatalPrefs()).toEqual({ layer: true, snow: false, sounds: false })
    expect(JSON.parse(localStorage.getItem(NATAL_STORAGE_KEY)!)).toEqual({
      layer: true,
      snow: false,
      sounds: false
    })
  })

  it('com o armazenamento bloqueado vale o padrão, e o que a pessoa desligou vale até fechar o app', async () => {
    globalThis.localStorage = brokenStorage()
    const { readNatalPrefs, writeNatalPrefs, natalLayerOn, setSeasonClock } = await load()
    setSeasonClock(at(NATAL))
    expect(readNatalPrefs()).toEqual({ layer: true, snow: true, sounds: true })
    expect(natalLayerOn()).toBe(true)
    writeNatalPrefs({ layer: false })
    expect(readNatalPrefs().layer).toBe(false)
    expect(natalLayerOn()).toBe(false)
  })
})

describe('camada ligada', () => {
  it('sem relógio (o padrão nos testes) fica desligada', async () => {
    const { natalLayerOn } = await load()
    expect(natalLayerOn()).toBe(false)
  })

  it('liga na temporada e desliga quando a pessoa desabilita', async () => {
    const { natalLayerOn, setSeasonClock, writeNatalPrefs } = await load()
    setSeasonClock(at(NATAL))
    expect(natalLayerOn()).toBe(true)
    writeNatalPrefs({ layer: false })
    expect(natalLayerOn()).toBe(false)
  })

  it('some sozinha depois de 6 de janeiro', async () => {
    const { natalLayerOn, setSeasonClock } = await load()
    setSeasonClock(at(new Date(2027, 0, 7)))
    expect(natalLayerOn()).toBe(false)
  })

  it('outra janela desabilitou: a leitura seguinte já vê', async () => {
    const { natalLayerOn, setSeasonClock, NATAL_STORAGE_KEY } = await load()
    setSeasonClock(at(NATAL))
    expect(natalLayerOn()).toBe(true)
    localStorage.setItem(NATAL_STORAGE_KEY, '{"layer":false}')
    expect(natalLayerOn()).toBe(false)
  })
})
