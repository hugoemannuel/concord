// Página das cenas de marco de nível para o app Android (docs/adr/0083): o mesmo código do
// LevelUpMilestone do desktop. O ponto de entrada (levelSceneEmbed.tsx) chama startLevelScene.
// Recebe o nível em window.__LEVEL_SCENE__ e avisa o fim por ReactNativeWebView.postMessage('done')
// (também quando o nível não tem cena).
import { useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import Crown from '../components/Crown'
import { buildScreenScene, sceneLayout, screenSceneFor, type ScreenScene } from '../lib/screenScene'
import { runScene } from '../lib/sceneRunner'

interface SceneRequest {
  level: number
  previous: number
}

declare global {
  interface Window {
    __LEVEL_SCENE__?: SceneRequest
    ReactNativeWebView?: { postMessage: (message: string) => void }
  }
}

// As animações do título e do tremor (assets/main.css e levelSpecial.css do desktop).
const CSS = `
html,body,#root{margin:0;height:100%;background:transparent;overflow:hidden;font-family:system-ui,Roboto,sans-serif}
@keyframes level-shake{0%,100%{transform:translate(0,0)}8%{transform:translate(calc(var(--shake)*-1),calc(var(--shake)*.6))}16%{transform:translate(var(--shake),calc(var(--shake)*-.5))}26%{transform:translate(calc(var(--shake)*-.7),calc(var(--shake)*-.4))}38%{transform:translate(calc(var(--shake)*.5),calc(var(--shake)*.4))}52%{transform:translate(calc(var(--shake)*-.3),calc(var(--shake)*.2))}70%{transform:translate(calc(var(--shake)*.15),0)}}
@keyframes level-ms-title{0%{transform:scale(.4);opacity:0}12%{transform:scale(1.12);opacity:1}22%{transform:scale(1)}82%{transform:scale(1);opacity:1}100%{transform:translateY(-16px) scale(1.06);opacity:0}}
@keyframes level-number-shine{0%{background-position:0% 50%}100%{background-position:200% 50%}}
`

const done = (): void => window.ReactNativeWebView?.postMessage('done')

export function Title({ scene, fontPx }: { scene: ScreenScene; fontPx: number }): React.JSX.Element {
  const showNumber = !scene.drawsNumber
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        animation: `level-ms-title ${scene.durationMs - scene.titleAt}ms cubic-bezier(.3,1.3,.5,1) ${scene.titleAt}ms both`
      }}
    >
      {scene.crown && (showNumber ? <Crown size={Math.round(fontPx * 0.45)} /> : <div style={{ height: (fontPx * 0.45 * 72) / 96 }} />)}
      <p
        style={{
          margin: 0,
          fontWeight: 800,
          lineHeight: 1,
          letterSpacing: scene.crown ? '0.18em' : '-0.02em',
          fontSize: scene.crown ? fontPx * 0.42 : fontPx,
          color: 'transparent',
          backgroundImage: scene.gradient,
          backgroundClip: 'text',
          WebkitBackgroundClip: 'text',
          visibility: showNumber ? undefined : 'hidden',
          filter: `drop-shadow(0 4px 24px ${scene.color}aa)`,
          ...(scene.shine ? { backgroundSize: '200% 100%', animation: 'level-number-shine 2.4s linear infinite' } : {})
        }}
      >
        {scene.numberText}
      </p>
      <p
        style={{
          margin: '8px 0 0',
          padding: '4px 16px',
          borderRadius: 999,
          border: `1px solid ${scene.color}88`,
          background: `linear-gradient(90deg, ${scene.accent}cc, ${scene.color}aa)`,
          color: '#fff',
          fontSize: 12,
          fontWeight: 800,
          letterSpacing: '0.3em',
          textTransform: 'uppercase',
          textShadow: '0 1px 2px rgba(0,0,0,.6)',
          boxShadow: '0 10px 15px rgba(0,0,0,.3)'
        }}
      >
        {scene.label}
      </p>
    </div>
  )
}

function SceneView({ scene }: { scene: ScreenScene }): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const layout = sceneLayout(window.innerWidth, window.innerHeight)
  useEffect(() => {
    const timer = setTimeout(done, scene.durationMs)
    const stop = canvasRef.current
      ? runScene(canvasRef.current, {
          w: layout.w,
          h: layout.h,
          durationMs: scene.durationMs,
          dpr: window.devicePixelRatio,
          inCall: false,
          build: (ctx) => buildScreenScene(scene.kind, { ...layout, ...scene, level: scene.level }, ctx)
        })
      : () => {}
    return () => {
      clearTimeout(timer)
      stop()
    }
  }, [scene, layout.w, layout.h])
  return (
    <div
      style={{ position: 'fixed', inset: 0, ['--shake' as string]: `${Math.min(6, scene.power * 4 + 1)}px` } as React.CSSProperties}
    >
      <div style={{ position: 'absolute', inset: 0, animation: `level-shake 600ms linear ${scene.impactMs}ms both` }}>
        <canvas ref={canvasRef} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
        <div style={{ position: 'absolute', left: '50%', top: layout.cy, transform: 'translate(-50%, -50%)' }}>
          <Title scene={scene} fontPx={layout.fontPx} />
        </div>
      </div>
    </div>
  )
}

export function startLevelScene(doc: Document = document, win: Window = window): void {
  const style = doc.createElement('style')
  style.textContent = CSS
  doc.head.appendChild(style)
  const request = win.__LEVEL_SCENE__
  const scene = request ? screenSceneFor(request.level, request.previous) : null
  const root = doc.getElementById('root')
  if (!scene || !root) return win.ReactNativeWebView?.postMessage('done')
  createRoot(root).render(<SceneView scene={scene} />)
}
