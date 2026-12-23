import { API_BASE_URL } from '../../../shared/lib/config'
import { profileMediaSrc } from '../../profile/lib/profileMedia'

/** A foto da pessoa (ou a inicial), no tamanho que a tela der. */
function Retrato({ name, url }: { name: string; url: string | null }): React.JSX.Element {
  const src = profileMediaSrc(url, API_BASE_URL, { animate: false })
  return (
    <span className="rt-retrato" aria-hidden="true">
      {src ? <img src={src} alt="" draggable={false} /> : name.trim().charAt(0).toUpperCase()}
    </span>
  )
}

export default Retrato
