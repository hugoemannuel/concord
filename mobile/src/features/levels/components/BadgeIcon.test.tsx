import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { useNetworkStore } from '../../../shared/store/networkStore'
import { BadgeIcon } from './BadgeIcon'

const HIDDEN = { includeHiddenElements: true }
const art = () => screen.queryByTestId('badge-arte', HIDDEN)
const star = () => screen.queryByTestId('badge-estrela', HIDDEN)

describe('BadgeIcon', () => {
  it('arte que não carrega vira a estrela, nunca um quadro vazio, e volta quando a rede volta', async () => {
    await render(<BadgeIcon category="mensagens" tier={1} rarity="comum" size={22} />)
    expect(star()).toBeNull()
    await fireEvent(art()!, 'error')
    expect(art()).toBeNull()
    expect(star()).toBeTruthy()
    await act(async () => useNetworkStore.setState({ online: false }))
    await act(async () => useNetworkStore.setState({ online: true }))
    expect(art()).toBeTruthy()
  })

  it('selo novo no servidor, sem arte neste app: a estrela', async () => {
    await render(<BadgeIcon category="inventado" tier={1} size={22} />)
    expect(star()).toBeTruthy()
  })
})
