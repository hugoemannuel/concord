import { lazy } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { renderToReadableStream, renderToStaticMarkup } from 'react-dom/server'
import { LazyMount, LazyRoute } from './LazyView'

async function renderAsync(el: React.JSX.Element): Promise<string> {
  const stream = await renderToReadableStream(el)
  await stream.allReady
  return new Response(stream).text()
}

describe('LazyRoute', () => {
  it('exibe role="status" com spinner enquanto o componente lazy suspende', () => {
    const Pendente = lazy(() => new Promise<{ default: () => React.JSX.Element }>(() => {}))
    const html = renderToStaticMarkup(
      <LazyRoute>
        <Pendente />
      </LazyRoute>
    )
    expect(html).toContain('role="status"')
    expect(html).toContain('animate-spin')
  })

  it('exibe o conteúdo quando o componente lazy resolve', async () => {
    const Resolvido = lazy(async () => ({
      default: (): React.JSX.Element => <main>Conteúdo carregado</main>
    }))
    const html = await renderAsync(
      <LazyRoute>
        <Resolvido />
      </LazyRoute>
    )
    expect(html).toContain('Conteúdo carregado')
    expect(html).not.toContain('role="status"')
  })
})

describe('LazyMount', () => {
  it('retorna vazio sem disparar o loader quando when é falso', () => {
    const loader = vi.fn(async () => ({
      default: (): React.JSX.Element => <span>Painel</span>
    }))
    const Painel = lazy(loader)
    const html = renderToStaticMarkup(
      <LazyMount when={false}>
        <Painel />
      </LazyMount>
    )
    expect(html).toBe('')
    expect(loader).not.toHaveBeenCalled()
  })

  it('carrega e renderiza o componente lazy quando when é verdadeiro', async () => {
    const loader = vi.fn(async () => ({
      default: (): React.JSX.Element => <span>Painel ativo</span>
    }))
    const Painel = lazy(loader)
    const html = await renderAsync(
      <LazyMount when={true}>
        <Painel />
      </LazyMount>
    )
    expect(loader).toHaveBeenCalledTimes(1)
    expect(html).toContain('Painel ativo')
  })
})
