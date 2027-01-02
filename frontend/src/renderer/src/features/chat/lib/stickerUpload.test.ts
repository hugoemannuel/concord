import { beforeEach, describe, expect, it, vi } from 'vitest'
import { shrinkImage } from '../../appearance/lib/themeImageFile'
import { pickStickerFile, submitSticker } from './stickerUpload'

vi.mock('../../appearance/lib/themeImageFile', () => ({ shrinkImage: vi.fn() }))

const image = (name: string, type: string, size = 10): File =>
  new File([new Uint8Array(size)], name, { type })

describe('pickStickerFile', () => {
  beforeEach(() => {
    vi.mocked(shrinkImage).mockReset().mockResolvedValue(new Blob(['menor']))
  })

  it('sem arquivo: nada muda', async () => {
    expect(await pickStickerFile(undefined, 'gato')).toBeNull()
  })

  it('aceita PNG, WebP e GIF como vieram e sugere o nome pelo arquivo (até 32 letras)', async () => {
    const file = image('Gato Feliz.png', 'image/png')
    expect(await pickStickerFile(file, '')).toEqual({ error: null, file, name: 'Gato Feliz' })
    const longo = image(`${'a'.repeat(40)}.webp`, 'image/webp')
    expect((await pickStickerFile(longo, ''))!.name).toBe('a'.repeat(32))
    expect((await pickStickerFile(image('x.gif', 'image/gif'), ''))!.file).not.toBeNull()
    expect(shrinkImage).not.toHaveBeenCalled()
  })

  it('mantém o nome que a pessoa já digitou', async () => {
    expect((await pickStickerFile(image('x.png', 'image/png'), 'risada'))!.name).toBe('risada')
  })

  it('foto JPG de vários MB vai redesenhada, menor (sem os dados da câmera)', async () => {
    const photo = image('Praia.jpeg', 'image/jpeg', 5 * 1024 * 1024)
    const picked = await pickStickerFile(photo, '')
    expect(shrinkImage).toHaveBeenCalledWith(photo, 512, 512)
    expect(picked).toMatchObject({ error: null, name: 'Praia', file: { name: 'Praia.jpeg', type: 'image/jpeg', size: 5 } })
  })

  it('JPG que não abre: explica', async () => {
    vi.mocked(shrinkImage).mockRejectedValue(new Error('x'))
    expect(await pickStickerFile(image('x.jpg', 'image/jpeg'), 'n')).toEqual({
      error: 'Não foi possível ler a imagem.',
      file: null,
      name: 'n'
    })
  })

  it.each([
    ['PNG acima de 1 MB', image('x.png', 'image/png', 1024 * 1024 + 1), 'A imagem deve ter no máximo 1 MB.'],
    ['foto acima de 20 MB', image('x.jpg', 'image/jpeg', 20 * 1024 * 1024 + 1), 'A foto é grande demais (máx. 20 MB).'],
    ['outro formato', image('x.bmp', 'image/bmp'), 'Apenas imagens PNG, JPG, WebP ou GIF são suportadas.']
  ])('recusa %s, sem trocar o escolhido', async (_, file, error) => {
    expect(await pickStickerFile(file, 'n')).toEqual({ error, file: null, name: 'n' })
  })
})

describe('submitSticker', () => {
  const file = image('gato.png', 'image/png')
  const fakeUi = (): Record<'setSubmitting' | 'setError' | 'success' | 'done', ReturnType<typeof vi.fn>> => ({
    setSubmitting: vi.fn(),
    setError: vi.fn(),
    success: vi.fn(),
    done: vi.fn()
  })

  it.each([
    ['sem imagem', null, 'gato', 'Selecione uma imagem para a figurinha.'],
    ['sem nome', file, '   ', 'Dê um nome para a figurinha.'],
    ['nome longo', file, 'a'.repeat(33), 'O nome pode ter no máximo 32 caracteres.']
  ])('%s: explica e não envia', async (_, picked, name, message) => {
    const ui = fakeUi()
    const upload = vi.fn()
    await submitSticker(picked, name, upload, ui)
    expect(ui.setError).toHaveBeenCalledWith(message)
    expect(upload).not.toHaveBeenCalled()
    expect(ui.setSubmitting).not.toHaveBeenCalled()
  })

  it('envia com o nome aparado, avisa e fecha', async () => {
    const ui = fakeUi()
    const upload = vi.fn().mockResolvedValue({})
    await submitSticker(file, ' gato ', upload, ui)
    expect(upload).toHaveBeenCalledWith('gato', file, 'gato.png')
    expect(ui.setSubmitting.mock.calls).toEqual([[true], [false]])
    expect(ui.setError).toHaveBeenCalledWith(null)
    expect(ui.success).toHaveBeenCalledWith('Figurinha adicionada com sucesso!')
    expect(ui.done).toHaveBeenCalled()
  })

  it('falha: mostra a mensagem do erro, ou a padrão', async () => {
    const ui = fakeUi()
    await submitSticker(file, 'gato', vi.fn().mockRejectedValue(new Error('cheio')), ui)
    expect(ui.setError).toHaveBeenLastCalledWith('cheio')
    expect(ui.done).not.toHaveBeenCalled()
    expect(ui.setSubmitting).toHaveBeenLastCalledWith(false)

    const other = fakeUi()
    await submitSticker(file, 'gato', vi.fn().mockRejectedValue('x'), other)
    expect(other.setError).toHaveBeenLastCalledWith('Não foi possível enviar a figurinha.')
  })
})
