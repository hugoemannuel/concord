import { beforeEach, expect, it, vi } from 'vitest'

const request = vi.hoisted(() => vi.fn(async (..._args: unknown[]) => ({})))
vi.mock('../../../shared/api/client', () => ({ request }))

import { deleteNoteMusic, deleteServerNoteMusic, uploadNoteMusic, uploadServerNoteMusic } from './noteMusic'

const clip = { data: Uint8Array.of(1, 2, 3), type: 'audio/webm' as const, durationMs: 30_000 }

beforeEach(() => request.mockClear())

it('manda o trecho como corpo, com o nome na URL e tempo para conexão lenta', async () => {
  await uploadNoteMusic(clip, 'Pão & Circo')
  const [path, options] = request.mock.calls[0] as [string, RequestInit & { timeoutMs: number }]
  expect(path).toBe('/users/me/note-music?duration_ms=30000&title=P%C3%A3o+%26+Circo')
  expect(options).toMatchObject({ method: 'POST', headers: { 'Content-Type': 'audio/webm' }, timeoutMs: 90_000 })
  expect(new Uint8Array(await (options.body as Blob).arrayBuffer())).toEqual(clip.data)
})

it('no servidor, a rota é a do perfil de lá', async () => {
  await uploadServerNoteMusic('s1', clip, 'Uma')
  await deleteServerNoteMusic('s1')
  await deleteNoteMusic()
  expect(request.mock.calls.map(([path]) => path)).toEqual([
    '/servers/s1/my-profile/note-music?duration_ms=30000&title=Uma',
    '/servers/s1/my-profile/note-music',
    '/users/me/note-music'
  ])
})
