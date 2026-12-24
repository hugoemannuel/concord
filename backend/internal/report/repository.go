package report

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

const (
	defaultListLimit = 50
	maxListLimit     = 100
	uniqueViolation  = "23505"
)

type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository {
	return &Repository{db: db}
}

const reportSelect = `
SELECT
	r.id, r.target_type, r.destination, r.status, r.category, r.details,
	r.reporter_id, COALESCE(rep.username, ''), COALESCE(rep.display_name, ''),
	r.reported_user_id, NULLIF(tgt.username, ''), NULLIF(tgt.display_name, ''),
	r.server_id, NULLIF(s.name, ''),
	r.channel_id, NULLIF(c.name, ''),
	r.conversation_id, r.message_id,
	r.evidence_snapshot, r.resolution_note, r.resolved_by, NULLIF(res.display_name, ''), r.resolved_at, r.created_at,
	` + noticeStateSQL + `, ` + punishmentSQL + `, ` + historySQL + `
FROM reports r
LEFT JOIN users rep ON rep.id = r.reporter_id
LEFT JOIN users tgt ON tgt.id = r.reported_user_id
LEFT JOIN users res ON res.id = r.resolved_by
LEFT JOIN servers s ON s.id = r.server_id
LEFT JOIN channels c ON c.id = r.channel_id`

func scanReport(row pgx.Row) (*Report, error) {
	var r Report
	err := row.Scan(
		&r.ID, &r.TargetType, &r.Destination, &r.Status, &r.Category, &r.Details,
		&r.ReporterID, &r.ReporterUsername, &r.ReporterName,
		&r.ReportedUserID, &r.ReportedUsername, &r.ReportedName,
		&r.ServerID, &r.ServerName,
		&r.ChannelID, &r.ChannelName,
		&r.ConversationID, &r.MessageID,
		&r.EvidenceSnapshot, &r.ResolutionNote, &r.ResolvedBy, &r.ResolverName, &r.ResolvedAt, &r.CreatedAt,
		&r.NoticeState, &r.Punishment, &r.HasHistory,
	)
	if err != nil {
		return nil, err
	}
	return &r, nil
}

func isUniqueViolation(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == uniqueViolation
}

// Create grava uma denúncia aberta e devolve a linha enriquecida.
func (r *Repository) Create(ctx context.Context, in Report) (*Report, error) {
	var id string
	err := r.db.QueryRow(ctx, `
		INSERT INTO reports (
			target_type, destination, status, category, details,
			reporter_id, reported_user_id, server_id, channel_id, conversation_id, message_id, evidence_snapshot
		) VALUES ($1, $2, 'open', $3, $4, $5, $6, $7, $8, $9, $10, $11)
		RETURNING id`,
		in.TargetType, in.Destination, in.Category, in.Details,
		in.ReporterID, in.ReportedUserID, in.ServerID, in.ChannelID, in.ConversationID, in.MessageID, in.EvidenceSnapshot,
	).Scan(&id)
	if isUniqueViolation(err) {
		return nil, ErrAlreadyReported
	}
	if err != nil {
		return nil, fmt.Errorf("criar denúncia: %w", err)
	}
	return r.FindByID(ctx, id)
}

// FindByID devolve a denúncia pelo id (ErrNotFound se não existe).
func (r *Repository) FindByID(ctx context.Context, id string) (*Report, error) {
	rep, err := scanReport(r.db.QueryRow(ctx, reportSelect+` WHERE r.id = $1`, id))
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("buscar denúncia: %w", err)
	}
	return rep, nil
}

// ListByServer lista denúncias enviadas aos administradores do servidor.
func (r *Repository) ListByServer(ctx context.Context, serverID string, filter ListFilter) ([]Report, error) {
	return r.listQueue(ctx, "r.destination = 'server' AND r.server_id = $1", []any{serverID}, filter)
}

// ListSalinha lista denúncias enviadas diretamente para a administração da Salinha.
func (r *Repository) ListSalinha(ctx context.Context, filter ListFilter) ([]Report, error) {
	return r.listQueue(ctx, "r.destination = 'salinha'", nil, filter)
}

func buildQueueQuery(baseCond string, args []any, filter ListFilter) (string, []any) {
	conds := []string{baseCond}
	if filter.Status != "" {
		if filter.Status != StatusOpen && filter.Status != StatusWaiting {
			args = append(args, filter.Status)
		}
		conds = append(conds, statusCond(filter.Status, len(args)))
	}
	if filter.TargetType != "" {
		args = append(args, filter.TargetType)
		conds = append(conds, fmt.Sprintf("r.target_type = $%d", len(args)))
	}
	args = append(args, clampLimit(filter.Limit))
	query := fmt.Sprintf("%s WHERE %s ORDER BY r.created_at DESC, r.id DESC LIMIT $%d", reportSelect, strings.Join(conds, " AND "), len(args))
	return query, args
}

func collectReport(row pgx.CollectableRow) (Report, error) {
	rep, err := scanReport(row)
	if err != nil {
		return Report{}, err
	}
	return *rep, nil
}

func (r *Repository) listQueue(ctx context.Context, baseCond string, args []any, filter ListFilter) ([]Report, error) {
	query, queryArgs := buildQueueQuery(baseCond, args, filter)
	rows, err := r.db.Query(ctx, query, queryArgs...)
	if err != nil {
		return nil, fmt.Errorf("listar denúncias: %w", err)
	}
	list, err := pgx.CollectRows(rows, collectReport)
	if err != nil {
		return nil, fmt.Errorf("listar denúncias: %w", err)
	}
	return nonNilReports(list), nil
}

func clampLimit(limit int) int {
	if limit <= 0 {
		return defaultListLimit
	}
	if limit > maxListLimit {
		return maxListLimit
	}
	return limit
}

// CountOpenByServer conta denúncias abertas destinadas ao servidor.
func (r *Repository) CountOpenByServer(ctx context.Context, serverID string) (int, error) {
	var count int
	err := r.db.QueryRow(ctx, `SELECT count(*) FROM reports WHERE destination = 'server' AND server_id = $1 AND status = 'open'`, serverID).Scan(&count)
	if err != nil {
		return 0, fmt.Errorf("contar denúncias do servidor: %w", err)
	}
	return count, nil
}

// CountOpenSalinha conta denúncias abertas destinadas à administração da Salinha.
func (r *Repository) CountOpenSalinha(ctx context.Context) (int, error) {
	var count int
	err := r.db.QueryRow(ctx, `SELECT count(*) FROM reports r WHERE destination = 'salinha' AND status = 'open' AND NOT `+waitingSQL).Scan(&count)
	if err != nil {
		return 0, fmt.Errorf("contar denúncias da Salinha: %w", err)
	}
	return count, nil
}

// Resolve finaliza uma denúncia aberta atomicamente; retorna ErrAlreadyResolved
// se já foi resolvida ou arquivada antes.
func (r *Repository) Resolve(ctx context.Context, id string, status Status, actorID, note string) (*Report, error) {
	tag, err := r.db.Exec(ctx, `
		UPDATE reports
		SET status = $2, resolution_note = $3, resolved_by = $4, resolved_at = now()
		WHERE id = $1 AND status = 'open'`,
		id, status, note, actorID,
	)
	if err != nil {
		return nil, fmt.Errorf("resolver denúncia: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return nil, r.resolveNotUpdated(ctx, id)
	}
	return r.FindByID(ctx, id)
}

func (r *Repository) resolveNotUpdated(ctx context.Context, id string) error {
	if _, err := r.FindByID(ctx, id); err != nil {
		return err
	}
	return ErrAlreadyResolved
}
