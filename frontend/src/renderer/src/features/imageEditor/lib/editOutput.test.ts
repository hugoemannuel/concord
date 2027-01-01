import { describe, expect, it, vi } from 'vitest'
import { resultOf } from '../hooks/useEditOutput'
import { ORIGINAL, rotateRight } from './editState'
import { editableType, type Photo } from './photo'

const file = new File([new Uint8Array([0xff, 0xd8, 0xff])], 'a.jpg')
const photo = { file } as Photo

describe('resultOf', () => {
  it('sem edição devolve o próprio original, sem regravar', async () => {
    const render = vi.fn()
    expect(await resultOf(photo, ORIGINAL, render)).toEqual({ file })
    expect(render).not.toHaveBeenCalled()
  })

  it('com edição guarda o original e o que foi feito, para continuar depois', async () => {
    const made = new File(['y'], 'a.jpg')
    const state = rotateRight(ORIGINAL)
    expect(await resultOf(photo, state, async () => made)).toEqual({
      file: made,
      edit: { original: file, state }
    })
  })
})

describe('editableType', () => {
  it('lê o tipo pelo começo do arquivo', async () => {
    expect(await editableType(file)).toBe('image/jpeg')
    expect(await editableType(new Blob(['GIF89a']))).toBeNull()
  })
})
