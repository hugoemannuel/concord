package moderacao

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct{ db *pgxpool.Pool }

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

// orNotFound: linha que não existe vira ErrNotFound; o resto ganha contexto.
func orNotFound(what string, err error) error {
	switch {
	case err == nil:
		return nil
	case errors.Is(err, pgx.ErrNoRows):
		return ErrNotFound
	}
	return fmt.Errorf("%s: %w", what, err)
}

// IsBot diz se a conta é de bot (ErrNoTarget: não existe mais).
func (r *Repository) IsBot(ctx context.Context, userID string) (bool, error) {
	var isBot bool
	err := orNotFound("ler a conta", r.db.QueryRow(ctx, `SELECT is_bot OR NOT active FROM users WHERE id = $1`, userID).Scan(&isBot))
	if errors.Is(err, ErrNotFound) {
		return false, ErrNoTarget
	}
	return isBot, err
}

func (r *Repository) AddNotice(ctx context.Context, n Notice) (string, error) {
	var id string
	err := r.db.QueryRow(ctx, `
		INSERT INTO report_notices (report_id, user_id, rule, items, body, deadline)
		VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
		n.ReportID, n.UserID, n.Rule, n.Items, n.Text, n.Deadline).Scan(&id)
	return id, orNotFound("gravar o aviso", err)
}

func (r *Repository) DeleteNotice(ctx context.Context, id string) error {
	_, err := r.db.Exec(ctx, `DELETE FROM report_notices WHERE id = $1`, id)
	return err
}

// FindNotice: só para a pessoa avisada.
func (r *Repository) FindNotice(ctx context.Context, id, userID string) (Notice, error) {
	var n Notice
	err := r.db.QueryRow(ctx, `
		SELECT n.id, n.report_id, n.user_id, n.rule, n.items, n.body, n.deadline, n.explanation, n.explained_at,
			r.status = 'open',
			NOT EXISTS (SELECT 1 FROM report_notices o WHERE o.report_id = n.report_id AND o.created_at > n.created_at)
		FROM report_notices n JOIN reports r ON r.id = n.report_id
		WHERE n.id = $1 AND n.user_id = $2`, id, userID).
		Scan(&n.ID, &n.ReportID, &n.UserID, &n.Rule, &n.Items, &n.Text, &n.Deadline, &n.Explanation, &n.ExplainedAt, &n.Open, &n.Latest)
	return n, orNotFound("ler o aviso", err)
}

// Explain grava a explicação uma vez só. false: já tinha.
func (r *Repository) Explain(ctx context.Context, id, text string) (bool, error) {
	tag, err := r.db.Exec(ctx, `
		UPDATE report_notices SET explanation = $2, explained_at = now()
		WHERE id = $1 AND explained_at IS NULL`, id, text)
	if err != nil {
		return false, fmt.Errorf("gravar a explicação: %w", err)
	}
	return tag.RowsAffected() == 1, nil
}

func (r *Repository) HasNotice(ctx context.Context, reportID string) (bool, error) {
	var has bool
	err := r.db.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM report_notices WHERE report_id = $1)`, reportID).Scan(&has)
	return has, err
}

// AddEvent soma uma linha ao histórico (actorID vazio: a própria pessoa ou o prazo).
func (r *Repository) AddEvent(ctx context.Context, reportID, actorID, kind string, detail any) error {
	raw, err := json.Marshal(detail)
	if err != nil {
		return err
	}
	_, err = r.db.Exec(ctx, `
		INSERT INTO report_events (report_id, actor_id, kind, detail) VALUES ($1, NULLIF($2, '')::uuid, $3, $4)`,
		reportID, actorID, kind, raw)
	if err != nil {
		return fmt.Errorf("gravar o histórico da denúncia: %w", err)
	}
	return nil
}

func (r *Repository) Events(ctx context.Context, reportID string) ([]Event, error) {
	rows, err := r.db.Query(ctx, `
		SELECT e.id, e.kind, u.display_name, e.detail, e.created_at
		FROM report_events e LEFT JOIN users u ON u.id = e.actor_id
		WHERE e.report_id = $1 ORDER BY e.id`, reportID)
	if err != nil {
		return nil, fmt.Errorf("ler o histórico da denúncia: %w", err)
	}
	return pgx.AppendRows([]Event{}, rows, pgx.RowToStructByPos[Event])
}
