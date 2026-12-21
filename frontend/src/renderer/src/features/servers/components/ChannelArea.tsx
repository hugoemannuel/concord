import type { ReactNode } from 'react'
import { TopicBody } from '../../topics/components/TopicView'
import type { OpenTopic } from '../../topics/hooks/useTopicView'

/**
 * O meio da tela do servidor: o canal ou, em tela cheia, o tópico no lugar dele.
 * O fórum fica montado por trás do post: ao voltar, a rolagem, a busca e o
 * filtro estão como a pessoa deixou.
 */
function ChannelArea({
  topic,
  fullTopic,
  keepChannel,
  children
}: {
  topic: OpenTopic
  fullTopic: boolean
  keepChannel: boolean
  /** O conteúdo do canal. */
  children: ReactNode
}): React.JSX.Element {
  return (
    <>
      {(keepChannel || !fullTopic) && (
        <div className={fullTopic ? 'hidden' : 'contents'}>{children}</div>
      )}
      {fullTopic && <TopicBody open={topic} />}
    </>
  )
}

export default ChannelArea
