import { StyleSheet } from 'react-native'
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import type { User } from '../../../../auth/store/authStore'
import { DECORATION_NONE_ID, DECORATION_PRESETS } from '../../../../profile/lib/decorationCatalog'
import type { ProfileEditing } from '../../../hooks/useProfileApply'
import { DecorationSheet } from './DecorationSheet'
import { NameplateSheet } from './NameplateSheet'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
const ok = () => jest.fn(() => Promise.resolve(null as string | null))
const user = { id: 'u1', username: 'ana', display_name: 'Ana', email: 'a@x.com', nameplate_mode: 'off' } as User
const editing = (over: Partial<ProfileEditing> = {}): ProfileEditing => ({ user, saving: false, progress: null, apply: ok(), pickImage: ok(), removeImage: ok(), setDecoration: ok(), setNameplate: ok(), ...over })

describe('DecorationSheet', () => {
  it('busca, escolhe e aplica; o erro mantém a folha aberta', async () => {
    const preset = DECORATION_PRESETS[0]
    const onApply = jest.fn().mockResolvedValueOnce('Sem conexão').mockResolvedValueOnce(null)
    const onClose = jest.fn()
    await render(<DecorationSheet name="Ana" current={DECORATION_NONE_ID} busy={false} onApply={onApply} onClose={onClose} />)
    expect(screen.getByRole('button', { name: 'Aplicar' })).toBeDisabled()
    await fireEvent.changeText(screen.getByLabelText('Buscar moldura'), preset.name)
    await fireEvent.press(screen.getByRole('radio', { name: preset.name }))
    await fireEvent.press(screen.getByRole('button', { name: 'Aplicar' }))
    expect(await screen.findByText('Sem conexão')).toBeOnTheScreen()
    expect(onClose).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByRole('button', { name: 'Aplicar' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(onApply).toHaveBeenCalledWith(preset.id)
  })

  it('só num servidor dá para usar a do perfil', async () => {
    const { rerender } = await render(<DecorationSheet name="Ana" current={null} inherit={{ globalId: null }} busy={false} onApply={ok()} onClose={jest.fn()} />)
    expect(screen.getByRole('radio', { name: 'Usar padrão do perfil' })).toBeOnTheScreen()
    await rerender(<DecorationSheet name="Ana" current={null} busy={false} onApply={ok()} onClose={jest.fn()} />)
    expect(screen.queryByRole('radio', { name: 'Usar padrão do perfil' })).toBeNull()
  })
})

describe('NameplateSheet', () => {
  it('imagem própria sem imagem abre o seletor; com imagem só liga', async () => {
    const e = editing()
    const { rerender } = await render(<NameplateSheet user={user} editing={e} onClose={jest.fn()} />)
    await fireEvent.press(screen.getByRole('radio', { name: 'Imagem própria' }))
    expect(e.pickImage).toHaveBeenCalledWith('nameplate')
    await rerender(<NameplateSheet user={{ ...user, nameplate_custom_url: '/f' }} editing={e} onClose={jest.fn()} />)
    await fireEvent.press(screen.getByRole('radio', { name: 'Imagem própria' }))
    expect(e.setNameplate).toHaveBeenCalledWith('custom')
  })
})

describe('NameplateSheet: estilo do nome (#1040)', () => {
  it('a prévia da faixa mostra o nome com o estilo', async () => {
    await render(<NameplateSheet user={{ ...user, name_style: { effect: 'solid', colors: ['#00ff00'] } }} editing={editing()} onClose={jest.fn()} />)
    expect(StyleSheet.flatten(screen.getByText('Ana').props.style).color).toBe('#00ff00')
  })
})
