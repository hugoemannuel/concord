package report

import (
	"context"
	"fmt"
)

// O que a moderação da Salinha (ADR 0132) acrescenta à fila: em que pé está o
// aviso mais novo e a punição valendo que nasceu da denúncia.
const (
	noticeStateSQL = `COALESCE((
		SELECT CASE WHEN n.explained_at IS NOT NULL THEN 'replied' WHEN n.deadline > now() THEN 'waiting' ELSE 'expired' END
		FROM report_notices n WHERE n.report_id = r.id ORDER BY n.created_at DESC LIMIT 1), '')`
	punishmentSQL = `COALESCE((
		SELECT p.kind FROM account_punishments p WHERE p.report_id = r.id AND p.lifted_at IS NULL LIMIT 1), '')`

	historySQL = `EXISTS (SELECT 1 FROM report_events e WHERE e.report_id = r.id)`

	// waitingSQL: avisada, dentro do prazo e sem resposta. Sai de "Em aberto".
	waitingSQL = `(r.status = 'open' AND ` + noticeStateSQL + ` = 'waiting')`
)

// statusCond: a condição de um filtro de status da fila. Só a fila da Salinha
// tem avisos, então na dos servidores "waiting" é sempre vazia.
func statusCond(status Status, arg int) string {
	switch status {
	case StatusWaiting:
		return waitingSQL
	case StatusOpen:
		return `r.status = 'open' AND NOT ` + waitingSQL
	}
	return fmt.Sprintf("r.status = $%d", arg)
}

// Reopen devolve a denúncia à fila. ErrAlreadyReported: a mesma pessoa já tem
// outra denúncia aberta para o mesmo alvo.
func (r *Repository) Reopen(ctx context.Context, id string) error {
	_, err := r.db.Exec(ctx, `
		UPDATE reports SET status = 'open', resolved_by = NULL, resolved_at = NULL, resolution_note = ''
		WHERE id = $1 AND status <> 'open'`, id)
	if isUniqueViolation(err) {
		return ErrAlreadyReported
	}
	if err != nil {
		return fmt.Errorf("reabrir denúncia: %w", err)
	}
	return nil
}

// MediaInUse: a imagem é prova de uma denúncia de perfil (user.MediaKeeper).
// Trocar o avatar depois do aviso não pode apagar a evidência.
func (r *Repository) MediaInUse(ctx context.Context, url string) (bool, error) {
	var used bool
	err := r.db.QueryRow(ctx, `
		SELECT EXISTS (
			SELECT 1 FROM reports WHERE target_type = 'profile' AND $1 IN (
				evidence_snapshot->'profile'->>'avatar_url',
				evidence_snapshot->'profile'->>'banner_url',
				evidence_snapshot->'profile'->'server_profile'->>'avatar_url',
				evidence_snapshot->'profile'->'server_profile'->>'banner_url'))`, url).Scan(&used)
	return used, err
}
