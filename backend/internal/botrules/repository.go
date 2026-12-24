package botrules

import (
	"context"
	"encoding/json"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct{ db *pgxpool.Pool }

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

const ruleColumns = `r.id::text, r.name, r.enabled, r.trigger, r.conditions, r.actions, r.last_run_at, r.last_error, r.last_error_at`

func scanRule(row pgx.Row, extra ...any) (Rule, error) {
	r := Rule{Status: &Status{}}
	into := append(extra, &r.ID, &r.Name, &r.Enabled, &r.Trigger, &r.Conditions, &r.Actions, &r.Status.LastRunAt, &r.Status.LastError, &r.Status.LastErrorAt)
	return r, row.Scan(into...)
}

// List são todas as regras do bot, na ordem da pessoa.
func (r *Repository) List(ctx context.Context, botID string) ([]Rule, error) {
	rows, err := r.db.Query(ctx, `SELECT `+ruleColumns+` FROM bot_rules r WHERE r.bot_id = $1 ORDER BY r.position LIMIT $2`, botID, MaxRules)
	if err != nil {
		return nil, err
	}
	rules, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (Rule, error) { return scanRule(row) })
	if rules == nil {
		rules = []Rule{}
	}
	return rules, err
}

// running: só o que o motor roda: regra ligada, de bot e dono ativos, em algum
// servidor (a DM com um bot também pede um servidor em comum).
const running = ` FROM bot_rules r JOIN bots b ON b.user_id = r.bot_id JOIN users u ON u.id = b.user_id JOIN users o ON o.id = b.owner_id
	WHERE r.enabled AND u.suspended_at IS NULL AND o.suspended_at IS NULL AND o.active
	AND EXISTS (SELECT 1 FROM bot_installs i WHERE i.bot_id = r.bot_id)`

// Running são as regras em vigor, por bot; botID vazio traz as de todos.
func (r *Repository) Running(ctx context.Context, botID string) (map[string][]Rule, error) {
	rows, err := r.db.Query(ctx, `SELECT r.bot_id::text, `+ruleColumns+running+` AND ($1 = '' OR r.bot_id::text = $1) ORDER BY r.bot_id, r.position`, botID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	bots := map[string][]Rule{}
	for rows.Next() {
		var id string
		rule, err := scanRule(rows, &id)
		if err != nil {
			return nil, err
		}
		bots[id] = append(bots[id], rule)
	}
	return bots, rows.Err()
}

// Replace troca a lista do bot. next dá o horário da regra de horário; a que não
// mudou de gatilho e continua ligada mantém o que tinha.
// Contador que nenhuma regra usa mais sai junto.
func (r *Repository) Replace(ctx context.Context, botID string, rules []Rule, next func(t Trigger) *time.Time) error {
	return pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		var found bool
		// Trava o bot: duas gravações juntas não se misturam.
		err := tx.QueryRow(ctx, `SELECT TRUE FROM bots WHERE user_id = $1 FOR UPDATE`, botID).Scan(&found)
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrBotGone
		}
		if err != nil {
			return err
		}
		ids := make([]string, len(rules))
		for i, rule := range rules {
			ids[i] = rule.ID
		}
		if _, err := tx.Exec(ctx, `DELETE FROM bot_rules WHERE bot_id = $1 AND id <> ALL($2::uuid[])`, botID, ids); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `DELETE FROM bot_rule_counters WHERE bot_id = $1 AND name <> ALL($2)`, botID, counterNames(rules)); err != nil {
			return err
		}
		for i, rule := range rules {
			if err := upsert(ctx, tx, botID, i, rule, next(rule.Trigger)); err != nil {
				return err
			}
		}
		return nil
	})
}

// upsert: o id de uma regra de outro bot não a alcança (nada é gravado, e quem
// chama trocou os ids de fora antes). Mudar a regra limpa o erro dela.
func upsert(ctx context.Context, tx pgx.Tx, botID string, position int, rule Rule, next *time.Time) error {
	trigger, _ := json.Marshal(rule.Trigger)
	conditions, _ := json.Marshal(rule.Conditions)
	actions, _ := json.Marshal(rule.Actions)
	_, err := tx.Exec(ctx, `
		INSERT INTO bot_rules AS r (id, bot_id, position, name, enabled, trigger, conditions, actions, next_run_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CASE WHEN $5 THEN $9::timestamptz END)
		ON CONFLICT (id) DO UPDATE SET position = EXCLUDED.position, name = EXCLUDED.name, enabled = EXCLUDED.enabled,
			trigger = EXCLUDED.trigger, conditions = EXCLUDED.conditions, actions = EXCLUDED.actions,
			next_run_at = CASE WHEN r.trigger = EXCLUDED.trigger AND r.enabled AND EXCLUDED.enabled THEN r.next_run_at ELSE EXCLUDED.next_run_at END,
			last_error = CASE WHEN `+sameRule+` THEN r.last_error END, last_error_at = CASE WHEN `+sameRule+` THEN r.last_error_at END
		WHERE r.bot_id = EXCLUDED.bot_id`,
		rule.ID, botID, position, rule.Name, rule.Enabled, trigger, conditions, actions, next)
	return err
}

const sameRule = `(r.trigger, r.conditions, r.actions, r.enabled) = (EXCLUDED.trigger, EXCLUDED.conditions, EXCLUDED.actions, EXCLUDED.enabled)`

// ForeignIDs: destes ids, os de regras de outros bots.
func (r *Repository) ForeignIDs(ctx context.Context, botID string, ids []string) ([]string, error) {
	rows, err := r.db.Query(ctx, `SELECT id::text FROM bot_rules WHERE bot_id <> $1 AND id = ANY($2::uuid[])`, botID, ids)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowTo[string])
}

// Mark grava como a regra se saiu; reason vazio = deu certo.
func (r *Repository) Mark(ctx context.Context, ruleID, reason string, at time.Time) error {
	_, err := r.db.Exec(ctx, `
		UPDATE bot_rules SET last_run_at = $3, last_error = NULLIF($2, ''), last_error_at = CASE WHEN $2 <> '' THEN $3::timestamptz END WHERE id = $1`, ruleID, reason, at)
	return err
}

// Due é uma regra de horário que venceu.
type Due struct {
	BotID string
	Rule  Rule
	// At: quando era para ela ter rodado.
	At time.Time
}

// ClaimDue reserva as vencidas: grava o próximo horário antes de alguém as rodar.
// Se o servidor cair no meio, a vez se perde; ela nunca sai duas vezes.
func (r *Repository) ClaimDue(ctx context.Context, now time.Time, limit int, next func(t Trigger) *time.Time) ([]Due, error) {
	var claimed []Due
	err := pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		rows, err := tx.Query(ctx, `SELECT r.bot_id::text, r.next_run_at, `+ruleColumns+running+`
			AND r.next_run_at <= $1 ORDER BY r.next_run_at LIMIT $2 FOR UPDATE OF r SKIP LOCKED`, now, limit)
		if err != nil {
			return err
		}
		claimed, err = pgx.CollectRows(rows, func(row pgx.CollectableRow) (d Due, err error) {
			d.Rule, err = scanRule(row, &d.BotID, &d.At)
			return d, err
		})
		if err != nil {
			return err
		}
		for _, d := range claimed {
			if _, err := tx.Exec(ctx, `UPDATE bot_rules SET next_run_at = $2 WHERE id = $1`, d.Rule.ID, next(d.Rule.Trigger)); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return claimed, nil
}

// maxCounters por bot e servidor: os nomes vêm das regras, que mudam sem limite.
const maxCounters = 100

// Count soma 1 no contador e devolve o valor. serverID vazio: conversa no privado.
func (r *Repository) Count(ctx context.Context, botID, serverID, name string) (value int64, err error) {
	err = r.db.QueryRow(ctx, `
		INSERT INTO bot_rule_counters AS c (bot_id, server_id, name, value)
		SELECT $1::uuid, NULLIF($2, '')::uuid, $3::varchar, 1
		WHERE (SELECT count(*) FROM bot_rule_counters WHERE bot_id = $1::uuid AND server_id IS NOT DISTINCT FROM NULLIF($2, '')::uuid AND name <> $3::varchar) < $4
		ON CONFLICT (bot_id, server_id, name) DO UPDATE SET value = c.value + 1 RETURNING value`, botID, serverID, name, maxCounters).Scan(&value)
	if errors.Is(err, pgx.ErrNoRows) {
		return 0, errors.New("contadores demais neste servidor")
	}
	return value, err
}

// Counter é o valor atual (0 se nunca contou).
func (r *Repository) Counter(ctx context.Context, botID, serverID, name string) (value int64, err error) {
	err = r.db.QueryRow(ctx, `
		SELECT value FROM bot_rule_counters WHERE bot_id = $1 AND server_id IS NOT DISTINCT FROM NULLIF($2, '')::uuid AND name = $3`, botID, serverID, name).Scan(&value)
	if errors.Is(err, pgx.ErrNoRows) {
		return 0, nil
	}
	return value, err
}

func (r *Repository) name(ctx context.Context, sql, id string) (name string, err error) {
	err = r.db.QueryRow(ctx, sql, id).Scan(&name)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", nil
	}
	return name, err
}

// Nomes para as variáveis; vazio se não existe mais.
func (r *Repository) ServerName(ctx context.Context, id string) (string, error) {
	return r.name(ctx, `SELECT name FROM servers WHERE id = $1`, id)
}

func (r *Repository) ChannelName(ctx context.Context, id string) (string, error) {
	return r.name(ctx, `SELECT name FROM channels WHERE id = $1`, id)
}

// RoleServer: de que servidor é o cargo ("" se foi apagado).
func (r *Repository) RoleServer(ctx context.Context, id string) (string, error) {
	return r.name(ctx, `SELECT server_id::text FROM roles WHERE id = $1`, id)
}
