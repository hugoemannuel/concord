import { Directory, File } from 'expo-file-system'
import { startActivityAsync } from 'expo-intent-launcher'
import { cleanupApks, downloadApk, openInstaller } from './apkInstaller'

const APK = 'https://github.com/hugoemannuel/concord/releases/download/android/salinha.apk'
const FileMock = File as unknown as jest.Mock & { downloadFileAsync: jest.Mock }

interface FakeFile {
  uri: string
  contentUri: string
  exists: boolean
  delete: jest.Mock
  rename: jest.Mock
}

function files(existing: string[]): FakeFile[] {
  const made: FakeFile[] = []
  FileMock.mockImplementation((_dir: unknown, name: string) => {
    const f = { uri: `file:///cache/${name}`, contentUri: `content://salinha/cache/${name}`, exists: existing.includes(name), delete: jest.fn(), rename: jest.fn() }
    made.push(f)
    return f
  })
  return made
}

beforeEach(() => FileMock.downloadFileAsync.mockReset())

describe('downloadApk', () => {
  it('APK daquela versão já baixado: reaproveita sem baixar', async () => {
    files(['salinha-9.apk'])
    await expect(downloadApk({ versionCode: 9, apk: APK })).resolves.toBe('content://salinha/cache/salinha-9.apk')
    expect(FileMock.downloadFileAsync).not.toHaveBeenCalled()
  })

  it('baixa num .part (apagando um parcial antigo) e só renomeia no fim', async () => {
    const made = files(['salinha-9.apk.part'])
    FileMock.downloadFileAsync.mockResolvedValue({})
    await downloadApk({ versionCode: 9, apk: APK })
    const part = made.find((f) => f.uri.endsWith('.part'))!
    expect(part.delete).toHaveBeenCalled()
    expect(FileMock.downloadFileAsync).toHaveBeenCalledWith(APK, part, { idempotent: true })
    expect(part.rename).toHaveBeenCalledWith('salinha-9.apk')
  })

  it('download falha: rejeita e nada vira o APK final', async () => {
    const made = files([])
    FileMock.downloadFileAsync.mockRejectedValue(new Error('UnableToDownload'))
    await expect(downloadApk({ versionCode: 9, apk: APK })).rejects.toThrow('UnableToDownload')
    expect(made.every((f) => f.rename.mock.calls.length === 0)).toBe(true)
  })
})

describe('openInstaller', () => {
  it('abre o instalador do Android com o APK', async () => {
    await openInstaller('content://salinha/cache/salinha-9.apk')
    expect(startActivityAsync).toHaveBeenCalledWith('android.intent.action.VIEW', {
      data: 'content://salinha/cache/salinha-9.apk',
      type: 'application/vnd.android.package-archive',
      flags: 1
    })
  })
})

describe('cleanupApks', () => {
  function cache(names: string[]) {
    const entries = names.map((name) => ({ name, delete: jest.fn() }))
    ;(Directory as unknown as jest.Mock).mockImplementation(() => ({ list: () => entries }))
    return entries
  }

  it('apaga os APKs e parciais de outras versões e guarda o da versão a instalar', () => {
    const entries = cache(['salinha-9.apk', 'salinha-10.apk.part', 'salinha-11.apk', 'outro.txt'])
    cleanupApks(11)
    const deleted = entries.filter((e) => e.delete.mock.calls.length).map((e) => e.name)
    expect(deleted).toEqual(['salinha-9.apk', 'salinha-10.apk.part'])
  })

  it('sem versão para instalar, apaga todos os APKs', () => {
    const entries = cache(['salinha-11.apk', 'outro.txt'])
    cleanupApks(null)
    expect(entries.filter((e) => e.delete.mock.calls.length).map((e) => e.name)).toEqual(['salinha-11.apk'])
  })

  it('erro ao listar ou apagar não derruba nada', () => {
    ;(Directory as unknown as jest.Mock).mockImplementation(() => ({ list: () => { throw new Error('io') } }))
    expect(() => cleanupApks(null)).not.toThrow()
  })
})
