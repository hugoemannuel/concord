import { act, fireEvent, render, screen } from '@testing-library/react-native'
import type { ClipBridge } from '../lib/clipBridge'
import { NOTE_CLIP_HTML } from '../lib/noteClipHtml.generated'
import { ClipPage } from './ClipPage'

const mockInject = jest.fn()
jest.mock('react-native-webview', () => {
  const React = jest.requireActual<typeof import('react')>('react')
  const { View } = jest.requireActual<typeof import('react-native')>('react-native')
  return {
    WebView: ({ ref, ...props }: { ref: React.Ref<unknown> }) => {
      React.useImperativeHandle(ref, () => ({ injectJavaScript: mockInject }))
      return React.createElement(View, props)
    }
  }
})

const page = () => screen.getByTestId('clip-page', { includeHiddenElements: true })
const say = (reply: object) => fireEvent(page(), 'message', { nativeEvent: { data: JSON.stringify(reply) } })

it('liga a ponte à página, que não navega nem lê arquivos; se ela morre, abre outra', async () => {
  let bridge!: ClipBridge
  const view = await render(<ClipPage onBridge={(b) => (bridge = b)} />)
  expect(page().props.source).toMatchObject({ html: NOTE_CLIP_HTML, baseUrl: expect.stringMatching(/^https:/) })
  expect(page().props.allowFileAccess).toBe(false)
  expect(page().props.onShouldStartLoadWithRequest()).toBe(false)

  const title = bridge.open('AAAA')
  await say({ type: 'ready' })
  await act(async () => {})
  expect(mockInject).toHaveBeenCalledWith('noteClip.open();true;')
  const crashed = expect(title).rejects.toThrow('morreu')
  await fireEvent(page(), 'renderProcessGone')
  await crashed

  const closed = expect(bridge.cut({ startMs: 0, lengthMs: 1000 }, 1000)).rejects.toThrow('fechou')
  await view.unmount()
  await closed
})
