import { handleSavedProfilesEvent } from './savedProfilesEvents'

describe('handleSavedProfilesEvent', () => {
  it('saved_profiles:changed recarrega a lista', () => {
    const refresh = jest.fn()
    handleSavedProfilesEvent(
      { type: 'saved_profiles:changed', payload: { user_id: 'eu' } },
      { refresh }
    )
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('ignora outros eventos', () => {
    const refresh = jest.fn()
    handleSavedProfilesEvent({ type: 'user:update', payload: {} }, { refresh })
    expect(refresh).not.toHaveBeenCalled()
  })
})
