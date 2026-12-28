import { musicEmbedSrc } from './youtubePlayer'
import { readBridge, staysInPlayer, toPlayerScript, youtubePage } from './youtubePage'

describe('página do player no WebView', () => {
  it('leva o player e a mensagem chega inteira a ele', () => {
    const src = musicEmbedSrc('kXYiU_JCYtU', 0)!
    expect(youtubePage(src)).toContain(src.replace(/&/g, '&amp;'))
    const seen: string[] = []
    const run = new Function('window', toPlayerScript('{"a":"\'\\n"}').replace(/ true$/, ''))
    run({ toPlayer: (m: string) => seen.push(m) })
    expect(seen).toEqual(['{"a":"\'\\n"}'])
  })

  it('lê a ponte e ignora mensagem quebrada', () => {
    expect(readBridge('{"origin":"https://x","data":"y"}')).toEqual({ origin: 'https://x', data: 'y' })
    expect(readBridge('null')).toBeNull()
    expect(readBridge('{')).toBeNull()
  })

  it('só o player abre aqui dentro', () => {
    const base = 'https://salinha.example'
    expect(staysInPlayer('about:blank', base)).toBe(true)
    expect(staysInPlayer(`${base}/`, base)).toBe(true)
    expect(staysInPlayer('https://www.youtube-nocookie.com/embed/x', base)).toBe(true)
    expect(staysInPlayer('https://www.youtube.com/watch?v=x', base)).toBe(false)
  })
})
