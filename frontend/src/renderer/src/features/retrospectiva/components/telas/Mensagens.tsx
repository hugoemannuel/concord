import type { RetroStory } from '../../api/retrospectiva'
import { bubblesFor } from '../../lib/bubbles'
import { count, dayLabel } from '../../lib/format'
import Numero from '../Numero'
import Selo from '../Selo'
import type { TelaProps } from './types'

function Details({ messages }: { messages: NonNullable<RetroStory['messages']> }): React.JSX.Element {
  const { busiest_day: day, place } = messages
  return (
    <div className="rt-frase">
      {day && day.count > 1 && (
        <p>
          Seu dia mais falante foi <strong>{dayLabel(day.date)}</strong>, com {count(day.count)}.
        </p>
      )}
      {place && (
        <p>
          O canal que mais ouviu você foi <strong>#{place.channel}</strong>, em {place.server}.
        </p>
      )}
    </div>
  )
}

function Mensagens({ story }: TelaProps): React.JSX.Element {
  const messages = story.messages!
  return (
    <div className="rt-mensagens">
      <div className="rt-pilha" aria-hidden="true">
        {bubblesFor(messages.total).map((b, i) => (
          <i
            key={i}
            data-cor={b.color}
            data-lado={b.side}
            style={{ '--x': b.x, '--y': b.y, '--t': b.size, '--g': b.tilt, '--i': i } as React.CSSProperties}
          />
        ))}
      </div>
      <div className="rt-texto">
        <p className="rt-bloco">
          <Numero value={messages.total} />
          <span className="rt-titulo">{messages.total === 1 ? 'mensagem sua' : 'mensagens suas'}</span>
        </p>
        <Details messages={messages} />
        <Selo story={story} metric="messages" />
      </div>
    </div>
  )
}

export default Mensagens
