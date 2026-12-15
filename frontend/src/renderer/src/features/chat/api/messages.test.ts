import { describe, expect, it } from 'vitest'
import { MESSAGE_LIMIT, messageListParams } from './messages'

describe('messageListParams', () => {
  it('sem cursor: manda apenas o limit padrão', () => {
    expect(messageListParams()).toBe(`limit=${MESSAGE_LIMIT}`)
    expect(messageListParams('')).toBe(`limit=${MESSAGE_LIMIT}`)
    expect(messageListParams({})).toBe(`limit=${MESSAGE_LIMIT}`)
  })

  it('string de cursor: mantém compatibilidade com before', () => {
    expect(messageListParams('msg-1')).toBe(`limit=${MESSAGE_LIMIT}&before=msg-1`)
  })

  it('objeto de consulta: suporta around, after e before', () => {
    expect(messageListParams({ around: 'msg-pin' })).toBe(`limit=${MESSAGE_LIMIT}&around=msg-pin`)
    expect(messageListParams({ after: 'msg-50' })).toBe(`limit=${MESSAGE_LIMIT}&after=msg-50`)
    expect(messageListParams({ before: 'msg-1' })).toBe(`limit=${MESSAGE_LIMIT}&before=msg-1`)
    expect(messageListParams({ around: 'a', after: 'b', before: 'c' })).toBe(
      `limit=${MESSAGE_LIMIT}&around=a`
    )
  })
})
