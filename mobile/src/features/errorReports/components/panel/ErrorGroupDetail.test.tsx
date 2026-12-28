import { fireEvent, render, screen } from '@testing-library/react-native'
import { ApiError } from '../../../../shared/api/client'
import { getErrorGroup, type ErrorGroupDetail as Detail } from '../../api/errorPanel'
import { ErrorGroupDetail } from './ErrorGroupDetail'

jest.mock('../../api/errorPanel')

const detail: Detail = {
  group: {
    fingerprint: 'fp1',
    source: 'mobile',
    kind: 'TypeError',
    message: 'x is undefined',
    first_seen: '2026-11-20T10:00:00Z',
    last_seen: '2026-11-25T09:00:00Z',
    count: 42,
    users: 3,
    versions: ['1.4.2'],
    systems: ['Android 34'],
    targets: ['android'],
    new_in_version: false
  },
  stack: 'at a (index.bundle:1:200)',
  translated: 'at handleSend (src/features/chat/send.ts:12:3)',
  screens: [{ screen: '/canal/:id', count: 40 }],
  recent: [{ at: '2026-11-25T09:00:00Z', username: 'ana', app_version: '1.4.2', os: 'Android 34', target: 'android', screen: '/canal/:id', in_call: true, in_live: false, count: 7 }]
}

describe('ErrorGroupDetail', () => {
  it('mostra a pilha traduzida, com a crua a um toque', async () => {
    jest.mocked(getErrorGroup).mockResolvedValue(detail)
    await render(<ErrorGroupDetail fingerprint="fp1" days={3} />)
    expect(await screen.findByText(detail.translated)).toBeOnTheScreen()
    expect(getErrorGroup).toHaveBeenCalledWith('fp1', 3)
    await fireEvent.press(screen.getByRole('link', { name: 'Ver pilha crua' }))
    expect(screen.getByText(detail.stack)).toBeOnTheScreen()
    expect(screen.getByText('Em call')).toBeOnTheScreen()
  })

  it('erro que sumiu do período não oferece tentar de novo', async () => {
    jest.mocked(getErrorGroup).mockRejectedValue(new ApiError(404, 'x'))
    await render(<ErrorGroupDetail fingerprint="fp1" days={1} />)
    expect(await screen.findByText('Esse erro não aparece no período escolhido.')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).toBeNull()
  })
})
