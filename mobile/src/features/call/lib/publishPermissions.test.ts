import { micBlockReason, publishAllowed, streamBlockReason } from './publishPermissions'

describe('publishAllowed', () => {
  it.each([
    [undefined, { microphone: true, stream: true }],
    [{ canPublish: true, canPublishSources: [] }, { microphone: true, stream: true }],
    [{ canPublish: false }, { microphone: false, stream: false }],
    [{ canPublish: true, canPublishSources: [2] }, { microphone: true, stream: false }],
    [{ canPublish: true, canPublishSources: [1, 3, 4] }, { microphone: false, stream: true }]
  ])('%j', (perms, expected) => {
    expect(publishAllowed(perms)).toEqual(expected)
  })
})

it('o motivo do bloqueio: moderador, sem permissão de falar e sem permissão de transmitir', () => {
  expect(micBlockReason({ canSpeak: false, serverMuted: true })).toMatch(/moderador silenciou/)
  expect(micBlockReason({ canSpeak: false, serverMuted: false })).toMatch(/falar neste canal/)
  expect(micBlockReason({ canSpeak: true, serverMuted: false })).toBeNull()
  expect(streamBlockReason(true)).toBeNull()
  expect(streamBlockReason(false)).toMatch(/transmitir neste canal/)
})
