import { describe, expect, it, vi } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

vi.spyOn(React, 'useSyncExternalStore').mockImplementation((_subscribe, getSnapshot) => getSnapshot())

import { useForumSettingsStore } from '../store/forumSettingsStore'
import ForumSettingsGate from './ForumSettingsGate'

describe('ForumSettingsGate', () => {
  it('com os ajustes só no cache, espera a leitura nova antes de montar o formulário', () => {
    useForumSettingsStore.getState().receive({
      channel_id: 'f1', guidelines: '', default_sort: 'activity', require_tag: false, tags: []
    })
    const form = vi.fn(() => null)
    renderToStaticMarkup(<ForumSettingsGate channelId="f1">{form}</ForumSettingsGate>)
    expect(form).not.toHaveBeenCalled()
  })
})
