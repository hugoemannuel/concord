package boasvindas

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// PermissionCache é o pedaço do permission.Service que esquece o snapshot de um
// servidor (o cache não tem TTL: quem escreve avisa).
type PermissionCache interface {
	InvalidateServer(serverID string)
}

type Repository struct {
	db    *pgxpool.Pool
	cache PermissionCache
}

func NewRepository(db *pgxpool.Pool, cache PermissionCache) *Repository {
	return &Repository{db: db, cache: cache}
}

const configColumns = `enabled, message, channel_ids, rules, questions, role_setters, rules_version`

func scanConfig(row pgx.Row) (Config, error) {
	c := emptyConfig()
	err := row.Scan(&c.Enabled, &c.Message, &c.ChannelIDs, &c.Rules, &c.Questions, &c.RoleSetters, &c.RulesVersion)
	if errors.Is(err, pgx.ErrNoRows) {
		return emptyConfig(), nil
	}
	return c, err
}

// Config: o que o dono montou (vazia e desligada se ele nunca mexeu).
func (r *Repository) Config(ctx context.Context, serverID string) (Config, error) {
	return scanConfig(r.db.QueryRow(ctx, `SELECT `+configColumns+` FROM server_boas_vindas WHERE server_id = $1`, serverID))
}

// SaveConfig grava a configuração inteira e devolve a de antes. Ao ligar, quem
// ficou no meio do caminho da última vez não é mais barrado; askAgain sobe a
// versão das regras, e quem já tinha aceitado precisa aceitar de novo.
func (r *Repository) SaveConfig(ctx context.Context, serverID string, cfg Config, askAgain bool) (old Config, err error) {
	defer r.cache.InvalidateServer(serverID)
	err = pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `INSERT INTO server_boas_vindas (server_id) VALUES ($1) ON CONFLICT DO NOTHING`, serverID); err != nil {
			return err
		}
		old, err = scanConfig(tx.QueryRow(ctx, `SELECT `+configColumns+` FROM server_boas_vindas WHERE server_id = $1 FOR UPDATE`, serverID))
		if err != nil {
			return err
		}
		if err := settleMembers(ctx, tx, serverID, old, cfg); err != nil {
			return err
		}
		version := old.RulesVersion
		if askAgain {
			version++
			// Quem usa um app antigo precisa do aviso de novo.
			if _, err := tx.Exec(ctx, `UPDATE server_boas_vindas_members SET warned_at = NULL WHERE server_id = $1`, serverID); err != nil {
				return err
			}
		}
		_, err := tx.Exec(ctx, `
			UPDATE server_boas_vindas
			SET enabled = $2, message = $3, channel_ids = $4, rules = $5, questions = $6, role_setters = $7, rules_version = $8, updated_at = NOW()
			WHERE server_id = $1`,
			serverID, cfg.Enabled, cfg.Message, cfg.ChannelIDs, cfg.Rules, cfg.Questions, cfg.RoleSetters, version)
		return err
	})
	return old, err
}

// settleMembers: a configuração nova passa a barrar e a de antes não barrava. Quem já
// estava aqui participava livremente, então fica com as regras em dia; ao ligar, também
// termina a apresentação de quem ficou no meio do caminho da última vez.
func settleMembers(ctx context.Context, tx pgx.Tx, serverID string, old, cfg Config) error {
	turnedOn := cfg.Enabled && !old.Enabled
	if !turnedOn && (gates(old) || !gates(cfg)) {
		return nil
	}
	_, err := tx.Exec(ctx, `
		UPDATE server_boas_vindas_members
		SET rules_version = $2, completed_at = CASE WHEN $3::boolean THEN COALESCE(completed_at, NOW()) ELSE completed_at END
		WHERE server_id = $1`, serverID, old.RulesVersion, turnedOn)
	return err
}

// Joined roda na transação que grava o membro (server.Service.SetJoinStep): com as
// boas-vindas ligadas, a pessoa nasce com a apresentação por fazer. Bots, não.
func (r *Repository) Joined(ctx context.Context, tx pgx.Tx, serverID, userID string) error {
	_, err := tx.Exec(ctx, `
		INSERT INTO server_boas_vindas_members (server_id, user_id, rules_version)
		SELECT b.server_id, u.id, CASE WHEN jsonb_array_length(b.rules) = 0 THEN b.rules_version ELSE 0 END
		FROM server_boas_vindas b
		JOIN users u ON u.id = $2 AND NOT u.is_bot
		WHERE b.server_id = $1 AND b.enabled
		ON CONFLICT DO NOTHING`, serverID, userID)
	return err
}

// Member: onde a pessoa parou (nil = não passa pelas boas-vindas).
func (r *Repository) Member(ctx context.Context, serverID, userID string) (*Member, error) {
	m := &Member{}
	err := r.db.QueryRow(ctx, `
		SELECT answers, completed_at IS NOT NULL OR voluntary FROM server_boas_vindas_members
		WHERE server_id = $1 AND user_id = $2`, serverID, userID).Scan(&m.Answers, &m.Completed)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	return m, err
}

// Accept grava o aceite da versão que a pessoa leu; false = essa versão não é mais
// a atual. Sem perguntas no servidor, a apresentação termina aqui.
func (r *Repository) Accept(ctx context.Context, serverID, userID string, version int) (bool, error) {
	defer r.cache.InvalidateServer(serverID)
	tag, err := r.db.Exec(ctx, `
		INSERT INTO server_boas_vindas_members AS m (server_id, user_id, rules_version, rules_accepted_at, completed_at, voluntary)
		SELECT b.server_id, $2, b.rules_version, NOW(), CASE WHEN jsonb_array_length(b.questions) = 0 THEN NOW() END, TRUE
		FROM server_boas_vindas b
		WHERE b.server_id = $1 AND b.enabled AND b.rules_version = $3
		ON CONFLICT (server_id, user_id) DO UPDATE
		SET rules_version = EXCLUDED.rules_version, rules_accepted_at = NOW(),
			completed_at = COALESCE(m.completed_at, EXCLUDED.completed_at)`, serverID, userID, version)
	return tag.RowsAffected() > 0, err
}

// Warn marca que a pessoa já foi avisada do que falta; true só na primeira vez.
func (r *Repository) Warn(ctx context.Context, serverID, userID string) (bool, error) {
	tag, err := r.db.Exec(ctx, `
		UPDATE server_boas_vindas_members SET warned_at = NOW()
		WHERE server_id = $1 AND user_id = $2 AND warned_at IS NULL`, serverID, userID)
	return tag.RowsAffected() > 0, err
}

// EventRoles: quais destes cargos mexem nos eventos do servidor.
func (r *Repository) EventRoles(ctx context.Context, roleIDs []string) (map[string]bool, error) {
	out := map[string]bool{}
	if len(roleIDs) == 0 {
		return out, nil
	}
	rows, err := r.db.Query(ctx, `SELECT role_id::text FROM event_role_actions WHERE actions <> 0 AND role_id = ANY($1::uuid[])`, roleIDs)
	if err != nil {
		return nil, err
	}
	ids, err := pgx.CollectRows(rows, pgx.RowTo[string])
	for _, id := range ids {
		out[id] = true
	}
	return out, err
}
