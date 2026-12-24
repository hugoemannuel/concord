import { useParams } from 'react-router-dom'
import NoticeCard from '../components/NoticeCard'

/** O link do aviso aberto fora da DM (/aviso/:id). */
function NoticePage(): React.JSX.Element {
  const { id = '' } = useParams()
  return (
    <main className="flex h-full w-full flex-col items-center overflow-y-auto bg-primary p-4 sm:p-6">
      <NoticeCard key={id} id={id} full />
    </main>
  )
}

export default NoticePage
