import StatusIcon from '../../../../shared/ui/StatusIcon'
import { useBotOnline } from '../../hooks/useBotOnline'

/** O recado, sem a consulta (para o teste e para a tela). */
export function OnlineSign({ online, hint }: { online: boolean; hint: string }): React.JSX.Element {
  return (
    <div
      role="status"
      className={`flex min-h-14 items-center gap-3 rounded-lg border px-4 py-3 ${
        online ? 'border-success/40 bg-success/10' : 'border-subtle bg-input'
      }`}
    >
      <span className={`shrink-0 ${online ? '' : 'animate-pulse motion-reduce:animate-none'}`}>
        <StatusIcon status={online ? 'online' : 'offline'} size={12} />
      </span>
      <p className="min-w-0 text-ds-sm">
        <span className={`font-medium ${online ? 'text-success' : 'text-strong'}`}>
          {online ? 'Seu bot está online!' : 'Esperando o bot se conectar…'}
        </span>{' '}
        <span className="text-muted">{online ? hint : 'Esta linha muda sozinha quando ele ligar.'}</span>
      </p>
    </div>
  )
}

/** Sinal ao vivo: muda sozinho quando o programa do bot se conecta. */
export default function BotOnlineSign({ botId, hint }: { botId: string; hint: string }): React.JSX.Element {
  return <OnlineSign online={useBotOnline(botId)} hint={hint} />
}
