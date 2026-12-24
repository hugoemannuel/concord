package boasvindas

import (
	"context"

	"github.com/jackc/pgx/v5"
)

// RoleResult: os cargos da pessoa depois das respostas, e o que mudou.
type RoleResult struct {
	RoleIDs        []string
	Added, Removed []string
}

func (r RoleResult) changed() bool { return len(r.Added)+len(r.Removed) > 0 }

// SaveAnswers grava as respostas e acerta os cargos na mesma transação. Só tira
// cargo que a pessoa ganhou por aqui, e só anota como daqui o que ela não tinha.
func (r *Repository) SaveAnswers(ctx context.Context, serverID, userID string, answers Answers, done bool, change roleChange) (res RoleResult, err error) {
	defer r.cache.InvalidateServer(serverID)
	err = pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		if err := saveMemberAnswers(ctx, tx, serverID, userID, answers, done); err != nil {
			return err
		}
		if res.Removed, err = dropRoles(ctx, tx, serverID, userID, change.drop); err != nil {
			return err
		}
		if res.Added, err = grantRoles(ctx, tx, serverID, userID, change.grant); err != nil {
			return err
		}
		res.RoleIDs, err = collect(ctx, tx, `SELECT role_id::text FROM member_roles WHERE server_id = $1 AND user_id = $2`, serverID, userID)
		return err
	})
	return res, err
}

// saveMemberAnswers: a linha fica presa até o fim da transação, então duas telas
// respondendo juntas não se atropelam. Quem não tinha linha é membro antigo que abriu
// as perguntas por vontade própria: a dele é voluntária e nunca o barra.
func saveMemberAnswers(ctx context.Context, tx pgx.Tx, serverID, userID string, answers Answers, done bool) error {
	_, err := tx.Exec(ctx, `
		INSERT INTO server_boas_vindas_members AS m (server_id, user_id, rules_version, answers, completed_at, voluntary)
		SELECT b.server_id, $2, b.rules_version, $3, CASE WHEN $4::boolean THEN NOW() END, TRUE
		FROM server_boas_vindas b WHERE b.server_id = $1
		ON CONFLICT (server_id, user_id) DO UPDATE
		SET answers = EXCLUDED.answers, completed_at = COALESCE(m.completed_at, EXCLUDED.completed_at)`,
		serverID, userID, answers, done)
	return err
}

func dropRoles(ctx context.Context, tx pgx.Tx, serverID, userID string, roleIDs []string) ([]string, error) {
	// A chave estrangeira tira a anotação junto com o cargo.
	return collect(ctx, tx, `
		DELETE FROM member_roles mr USING server_boas_vindas_roles g
		WHERE mr.server_id = $1 AND mr.user_id = $2 AND mr.role_id = ANY($3::uuid[])
			AND g.server_id = mr.server_id AND g.user_id = mr.user_id AND g.role_id = mr.role_id
		RETURNING mr.role_id::text`, serverID, userID, roleIDs)
}

// grantRoles confere as permissões do cargo mais uma vez, agora no banco: o
// snapshot usado na decisão pode ter ficado velho neste meio-tempo.
func grantRoles(ctx context.Context, tx pgx.Tx, serverID, userID string, roleIDs []string) ([]string, error) {
	added, err := collect(ctx, tx, `
		INSERT INTO member_roles (server_id, user_id, role_id)
		SELECT r.server_id, $2, r.id FROM roles r
		WHERE r.server_id = $1 AND r.id = ANY($3::uuid[]) AND NOT r.is_default AND NOT r.is_system AND r.bot_id IS NULL
			AND r.permissions & ~$4::bigint = 0
		ON CONFLICT DO NOTHING
		RETURNING role_id::text`, serverID, userID, roleIDs, memberPerms)
	if err != nil || len(added) == 0 {
		return added, err
	}
	_, err = tx.Exec(ctx, `
		INSERT INTO server_boas_vindas_roles (server_id, user_id, role_id)
		SELECT $1, $2, unnest($3::uuid[])`, serverID, userID, added)
	return added, err
}

func collect(ctx context.Context, tx pgx.Tx, sql string, args ...any) ([]string, error) {
	rows, err := tx.Query(ctx, sql, args...)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowTo[string])
}
