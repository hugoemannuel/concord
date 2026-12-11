import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import AnnouncementGateView from './AnnouncementGateView'

const Content = ({ onClose }: { onClose(): void; onOpen(path: string): void }): React.JSX.Element => (
  <button onClick={onClose}>Anúncio X</button>
)

describe('AnnouncementGateView', () => {
  it('com anúncio pendente mostra o anúncio e não o fallback', () => {
    const html = renderToStaticMarkup(
      <AnnouncementGateView announcement={{ id: 'x', Content }} fallback={<p>votação</p>} onClose={() => {}} onOpen={() => {}} />
    )
    expect(html).toContain('Anúncio X')
    expect(html).not.toContain('votação')
  })

  it('sem anúncio mostra o fallback', () => {
    const html = renderToStaticMarkup(
      <AnnouncementGateView announcement={null} fallback={<p>votação</p>} onClose={() => {}} onOpen={() => {}} />
    )
    expect(html).toContain('votação')
  })
})
