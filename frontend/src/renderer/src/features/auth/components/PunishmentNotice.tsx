import { punishmentText, type Punishment } from '../lib/punishment'
import { AuthBanner } from './AuthParts'

/** No login, no lugar do erro: por que a conta não entra e até quando. */
function PunishmentNotice({ punishment }: { punishment: Punishment }): React.JSX.Element {
  const text = punishmentText(punishment)
  return (
    <AuthBanner tone="error">
      <p className="font-bold">{text.title}</p>
      <p>{text.body}</p>
      <p className="mt-2 break-words">Motivo: {text.reason}</p>
      {text.servers.length > 0 && (
        <>
          <p className="mt-2">Seus servidores:</p>
          <ul className="break-words">
            {text.servers.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </>
      )}
    </AuthBanner>
  )
}

export default PunishmentNotice
