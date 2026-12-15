package admin

import (
	"context"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// AuditRepository lê a auditoria do painel (a gravação é do AuditLog).
type AuditRepository struct {
	db *pgxpool.Pool
}

func NewAuditRepository(db *pgxpool.Pool) *AuditRepository {
	return &AuditRepository{db: db}
}

// O rótulo do alvo: o @ da conta ou o nome do servidor; o cast só roda com
// um uuid (outras áreas podem gravar alvos que não são).
const auditListSQL = `
	SELECT a.id, a.actor_id::text, COALESCE(u.username, ''), COALESCE(u.display_name, ''), COALESCE(u.avatar_url, ''),
		a.action, a.target_type, a.target_id,
		COALESCE(CASE WHEN a.target_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
			CASE a.target_type
				WHEN 'usuario' THEN (SELECT '@' || t.username FROM users t WHERE t.id = a.target_id::uuid)
				WHEN 'servidor' THEN (SELECT s.name FROM servers s WHERE s.id = a.target_id::uuid)
			END
		END, ''),
		a.detail, a.created_at
	FROM admin_audit_log a
	LEFT JOIN users u ON u.id = a.actor_id
	WHERE ($1 = '' OR a.actor_id = NULLIF($1, '')::uuid)
		AND ($2 = '' OR a.action = $2)
		AND ($3 = 0 OR a.id < $3)
	ORDER BY a.id DESC
	LIMIT $4`

// List: a página da auditoria, da mais nova para a mais antiga. ActorID tem
// que ser um uuid (o handler confere).
func (r *AuditRepository) List(ctx context.Context, f AuditFilter) (AuditPage, error) {
	rows, err := r.db.Query(ctx, auditListSQL, f.ActorID, f.Action, f.Before, AuditPageSize+1)
	if err != nil {
		return AuditPage{}, err
	}
	entries, err := pgx.CollectRows(rows, scanAuditEntry)
	if err != nil {
		return AuditPage{}, err
	}
	page, more := pageOf(entries, AuditPageSize)
	return AuditPage{Entries: page, HasMore: more}, nil
}

func scanAuditEntry(row pgx.CollectableRow) (AuditEntry, error) {
	var e AuditEntry
	var actorID *string
	var p Person
	err := row.Scan(&e.ID, &actorID, &p.Username, &p.DisplayName, &p.AvatarURL,
		&e.Action, &e.TargetType, &e.TargetID, &e.TargetLabel, &e.Detail, &e.CreatedAt)
	if actorID != nil {
		p.ID = *actorID
		e.Actor = &p
	}
	return e, err
}

// Filters: quem já agiu e as ações que existem na auditoria.
func (r *AuditRepository) Filters(ctx context.Context) (AuditFilters, error) {
	rows, err := r.db.Query(ctx, `
		SELECT u.id::text, u.username, u.display_name, COALESCE(u.avatar_url, '')
		FROM users u WHERE u.id IN (SELECT DISTINCT actor_id FROM admin_audit_log)
		ORDER BY u.username LIMIT 100`)
	if err != nil {
		return AuditFilters{}, err
	}
	actors, err := pgx.CollectRows(rows, scanPerson)
	if err != nil {
		return AuditFilters{}, err
	}
	rows, err = r.db.Query(ctx, `SELECT DISTINCT action FROM admin_audit_log ORDER BY action LIMIT 200`)
	if err != nil {
		return AuditFilters{}, err
	}
	actions, err := pgx.CollectRows(rows, pgx.RowTo[string])
	return AuditFilters{Actors: nonNil(actors), Actions: nonNil(actions)}, err
}

func scanPerson(row pgx.CollectableRow) (Person, error) {
	var p Person
	err := row.Scan(&p.ID, &p.Username, &p.DisplayName, &p.AvatarURL)
	return p, err
}

// nonNil: lista vazia sai [] no JSON, não null.
func nonNil[T any](list []T) []T {
	if list == nil {
		return []T{}
	}
	return list
}
