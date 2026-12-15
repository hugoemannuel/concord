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
/** As preferências de quem nunca mexeu em nada, com o que o teste mudar por cima. */
const prefs = (over: Record<string, boolean> = {}): Record<string, boolean> => ({
  layer: true,
  chosen: false,
  snow: true,
  sounds: true,
  fun: true,
  ...over
})

beforeEach(() => {
  vi.resetModules()
  globalThis.localStorage = memoryStorage()
})

describe('temporada de Natal 2026', () => {
  it('vai de 1º de dezembro de 2026 a 5 de janeiro de 2027, na data do aparelho', async () => {
    const { inNatalSeason } = await load()
    expect(inNatalSeason(new Date(2026, 10, 30, 23, 59))).toBe(false)
    expect(inNatalSeason(new Date(2026, 11, 1))).toBe(true)
    expect(inNatalSeason(new Date(2027, 0, 5, 23, 59))).toBe(true)
    expect(inNatalSeason(new Date(2027, 0, 6))).toBe(false)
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
    expect(DEFAULT_NATAL_PREFS).toEqual(prefs())
  })

  it('lê só o que veio como booleano', async () => {
    const { parseNatalPrefs } = await load()
    expect(parseNatalPrefs('{"layer":false}')).toEqual(prefs({ layer: false }))
    expect(parseNatalPrefs('{"layer":"não","snow":0,"sounds":false,"fun":false,"chosen":true}')).toEqual(
      prefs({ sounds: false, fun: false, chosen: true })
    )
  })

  it('gravar junta com o que já estava salvo', async () => {
    const { writeNatalPrefs, readNatalPrefs, NATAL_STORAGE_KEY } = await load()
    writeNatalPrefs({ snow: false })
    expect(writeNatalPrefs({ sounds: false })).toEqual(prefs({ snow: false, sounds: false }))
    expect(readNatalPrefs()).toEqual(prefs({ snow: false, sounds: false }))
    expect(JSON.parse(localStorage.getItem(NATAL_STORAGE_KEY)!)).toEqual(prefs({ snow: false, sounds: false }))
  })

  it('com o armazenamento bloqueado vale o padrão, e o que a pessoa desligou vale até fechar o app', async () => {
    globalThis.localStorage = brokenStorage()
    const { readNatalPrefs, writeNatalPrefs, natalLayerOn, setSeasonClock } = await load()
    setSeasonClock(at(NATAL))
    expect(readNatalPrefs()).toEqual(prefs())
    expect(natalLayerOn()).toBe(true)
    writeNatalPrefs({ layer: false })
    expect(readNatalPrefs().layer).toBe(false)
    expect(natalLayerOn()).toBe(false)
  })
})

describe('armazenamento que lê mas não grava (cota cheia)', () => {
  it('o que a pessoa desligou vale até fechar o app', async () => {
    const storage = memoryStorage()
    globalThis.localStorage = {
      ...storage,
      setItem: () => {
        throw new Error('cota cheia')
      }
    }
    const { readNatalPrefs, writeNatalPrefs, natalLayerOn, setSeasonClock } = await load()
    setSeasonClock(at(NATAL))
    expect(natalLayerOn()).toBe(true)
    writeNatalPrefs({ layer: false })
    expect(readNatalPrefs()).toEqual(prefs({ layer: false }))
    expect(natalLayerOn()).toBe(false)
  })

  it('quando a gravação volta a funcionar, vale o que está salvo', async () => {
    const storage = memoryStorage()
    let full = true
    globalThis.localStorage = {
      ...storage,
      setItem: (k: string, v: string) => {
        if (full) throw new Error('cota cheia')
        storage.setItem(k, v)
      }
    }
    const { readNatalPrefs, writeNatalPrefs } = await load()
    writeNatalPrefs({ snow: false })
    full = false
    writeNatalPrefs({ sounds: false })
    expect(readNatalPrefs()).toEqual(prefs({ snow: false, sounds: false }))
    expect(JSON.parse(storage.getItem('salinha.natal.2026')!)).toEqual(prefs({ snow: false, sounds: false }))
  })
})

describe('temporada aberta', () => {
  it('só com relógio e dentro das datas, ligada ou não a camada', async () => {
    const { natalSeasonOpen, setSeasonClock, writeNatalPrefs } = await load()
    expect(natalSeasonOpen()).toBe(false)
    setSeasonClock(at(NATAL))
    writeNatalPrefs({ layer: false })
    expect(natalSeasonOpen()).toBe(true)
    setSeasonClock(at(new Date(2027, 0, 7)))
    expect(natalSeasonOpen()).toBe(false)
  })
})

describe('quanto falta para a temporada acabar', () => {
  it('em milissegundos até o primeiro instante de 6 de janeiro', async () => {
    const { msUntilSeasonEnd, setSeasonClock } = await load()
    setSeasonClock(at(new Date(2027, 0, 5, 23, 59, 0)))
    expect(msUntilSeasonEnd()).toBe(60_000)
  })

  it('fora da temporada, ou sem relógio, não há o que esperar', async () => {
    const { msUntilSeasonEnd, setSeasonClock } = await load()
    expect(msUntilSeasonEnd()).toBeNull()
    setSeasonClock(at(new Date(2027, 0, 6)))
    expect(msUntilSeasonEnd()).toBeNull()
    setSeasonClock(at(new Date(2026, 10, 30)))
    expect(msUntilSeasonEnd()).toBeNull()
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

  it('some sozinha depois de 5 de janeiro', async () => {
    const { natalLayerOn, setSeasonClock } = await load()
    setSeasonClock(at(new Date(2027, 0, 6)))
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
