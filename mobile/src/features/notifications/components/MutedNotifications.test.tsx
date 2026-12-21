import { fireEvent, render, screen } from '@testing-library/react-native'
import { useServersStore } from '../../servers/store/serversStore'
import { useNotifySettingsStore } from '../store/notifySettingsStore'
import { MutedNotifications, mutedRows } from './MutedNotifications'

const s = (over = {}) => ({ muted: false, muted_until: null, level: 'all' as const, suppress_everyone: false, ...over })
const servers = [{ id: 's1', name: 'Sala', owner_id: 'x' }]
const channels = { s1: [{ id: 'c1', name: 'geral' }] }

describe('MutedNotifications', () => {
  it('lista servidor e canal com o resumo; Editar abre a folha', async () => {
    useServersStore.setState({ servers, channelsByServer: channels as never })
    useNotifySettingsStore.setState({ servers: { s1: s({ muted: true }) }, channels: { c1: s({ level: 'mentions' }) }, modal: null })
    await render(<MutedNotifications />)
    expect(screen.getByText('Silenciado')).toBeOnTheScreen()
    expect(screen.getByText('Só @menções')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Editar #geral' }))
    expect(useNotifySettingsStore.getState().modal).toEqual({ serverId: 's1', channelId: 'c1', name: 'geral' })
  })

  it('sem nada personalizado: o aviso de lista vazia', async () => {
    useNotifySettingsStore.setState({ servers: {}, channels: {} })
    await render(<MutedNotifications />)
    expect(screen.getByText('Nenhum servidor ou canal silenciado ou personalizado.')).toBeOnTheScreen()
  })

  it('mute vencido, servidor desconhecido e canal não carregado ficam de fora', () => {
    const now = Date.now()
    const rows = mutedRows({ s1: s({ muted: true, muted_until: new Date(now - 1000).toISOString() }), sx: s({ muted: true }) }, { cx: s({ muted: true }) }, servers, channels, now)
    expect(rows).toEqual([])
  })

  it('fórum e tópico aparecem sem #, e o Editar sabe o que são', () => {
    const muted = s({ muted: true })
    const byServer = { s1: [{ id: 'f1', name: 'ideias', type: 'forum' }] }
    const rows = mutedRows({}, { f1: muted, t1: muted }, servers, byServer, Date.now(), { t1: { name: 'Raid', server_id: 's1' } })
    expect(rows.map((r) => [r.title, r.detail, r.target.kind])).toEqual([
      ['ideias', 'Sala', 'forum'],
      ['Raid', 'Sala', 'topic']
    ])
  })
})
