import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Text } from 'react-native'
import type { DraftAttachment } from '../../chat/lib/attachments'
import { ORIGINAL } from '../lib/editState'
import { editableType } from '../lib/photo'
import { useImageEditorStore } from '../store/imageEditorStore'
import { EditablePreview } from './EditablePreview'

jest.mock('../lib/photo', () => ({ editableType: jest.fn() }))

const file = { uri: 'file:///a.jpg', name: 'a.jpg', mimeType: 'image/jpeg', size: 10 }
const draft: DraftAttachment = { localId: 'd1', file, kind: 'image', status: 'done', progress: 1 }
const show = (d: DraftAttachment, onReplace = jest.fn()) => render(<EditablePreview draft={d} onReplace={onReplace}><Text>foto</Text></EditablePreview>)
const button = () => screen.queryByRole('button', { name: 'Editar foto a.jpg' })

describe('EditablePreview', () => {
  it('imagem animada (ou que não abre) não tem o editar', async () => {
    jest.mocked(editableType).mockReturnValue(null)
    await show(draft)
    expect(button()).toBeNull()
    expect(screen.getByText('foto')).toBeOnTheScreen()
  })

  it('tocar abre o editor de onde a edição parou e troca o anexo pelo resultado', async () => {
    jest.mocked(editableType).mockReturnValue('image/jpeg')
    const onReplace = jest.fn()
    const edit = { original: { ...file, uri: 'file:///original.jpg' }, state: { ...ORIGINAL, turns: 1 } }
    await show({ ...draft, edit }, onReplace)
    await fireEvent.press(button()!)
    expect(useImageEditorStore.getState().request).toBe(edit)
    await act(async () => useImageEditorStore.getState().finish({ file }))
    expect(onReplace).toHaveBeenCalledWith('d1', { file })
  })

  it('desistir não troca nada', async () => {
    jest.mocked(editableType).mockReturnValue('image/jpeg')
    const onReplace = jest.fn()
    await show(draft, onReplace)
    await fireEvent.press(button()!)
    expect(useImageEditorStore.getState().request).toEqual({ original: file, state: ORIGINAL })
    await act(async () => useImageEditorStore.getState().finish(null))
    expect(onReplace).not.toHaveBeenCalled()
  })
})
