import { ApiError } from '../../../shared/api/client'

const MESSAGES: Record<string, string> = {
  already_resolved: 'Esta denúncia já foi finalizada.',
  no_target: 'A conta denunciada não existe mais.',
  protected_account: 'Conta do time ou de bot não pode ser punida por aqui.',
  invalid_servers: 'Os servidores da pessoa mudaram. Confira as escolhas de novo.',
  confirm_delete: 'Confirme que quer apagar o servidor de vez.',
  already_reported: 'Já existe outra denúncia aberta sobre a mesma conta ou servidor.',
  not_punished: 'Esta conta já foi reativada.',
  already_answered: 'Você já enviou sua explicação.',
  moderator_account: 'Só o time pode agir sobre outro moderador global.',
  team_punishment: 'Esta conta foi punida pelo time. Só o time pode mudar.',
  own_account: 'Você não pode fazer isso na sua própria conta.',
  invalid_input: 'Confira os campos e tente de novo.'
}

export function moderacaoError(err: unknown): string {
  const known = err instanceof ApiError && err.code ? MESSAGES[err.code] : undefined
  return known ?? 'Não foi possível concluir. Tente de novo.'
}
