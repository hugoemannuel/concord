package permission

import "context"

// loadUnaccepted: quem entrou com as boas-vindas ligadas e ainda não aceitou a
// versão atual das regras (ADR 0119). Sem regras ou desligadas, ninguém.
func (r *Repository) loadUnaccepted(ctx context.Context, snap *Snapshot) error {
	rows, err := r.db.Query(ctx, `
		SELECT m.user_id
		FROM server_boas_vindas b
		JOIN server_boas_vindas_members m ON m.server_id = b.server_id AND m.rules_version < b.rules_version AND NOT m.voluntary
		WHERE b.server_id = $1 AND b.enabled AND jsonb_array_length(b.rules) > 0`, snap.ServerID)
	if err != nil {
		return err
	}
	defer rows.Close()
	for rows.Next() {
		var userID string
		if err := rows.Scan(&userID); err != nil {
			return err
		}
		snap.WithUnaccepted(userID)
	}
	return rows.Err()
}
