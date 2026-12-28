package salinhasemjogo

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// AdminRepository: consultas e remoção de partidas para o painel do time.
type AdminRepository struct {
	db *pgxpool.Pool
}

func NewAdminRepository(db *pgxpool.Pool) *AdminRepository {
	return &AdminRepository{db: db}
}

func (r *AdminRepository) Get(ctx context.Context, id string) (*Match, []Seat, error) {
	return NewRepository(r.db).Get(ctx, id)
}

func (r *AdminRepository) ServerName(ctx context.Context, serverID string) (string, error) {
	return NewRepository(r.db).ServerName(ctx, serverID)
}

const adminMatchSelect = `
	SELECT m.id::text, m.kind, m.status, m.game, m.note, m.team_size, m.starts_at, m.created_at,
		s.id::text, s.name, NULLIF(s.icon_url, ''),
		cs.id::text, COALESCE(cs.name, ''), NULLIF(cs.icon_url, ''),
		COALESCE(ch.name, ''),
		u.id::text, u.username, u.display_name, COALESCE(u.avatar_url, ''),
		(SELECT count(*) FROM sej_seats st WHERE st.match_id = m.id AND st.user_id IS NOT NULL)::int,
		(SELECT count(*) FROM sej_seats st WHERE st.match_id = m.id AND st.placeholder)::int
	FROM sej_matches m
	JOIN servers s ON s.id = m.server_id
	LEFT JOIN servers cs ON cs.id = m.challenger_server_id
	LEFT JOIN channels ch ON ch.id = m.channel_id
	JOIN users u ON u.id = m.created_by`

var adminLikeEscaper = strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)

// AdminList devolve uma página de partidas filtradas, das mais recentes para as mais antigas.
func (r *AdminRepository) AdminList(ctx context.Context, f AdminFilter) (AdminMatchPage, error) {
	pattern := ""
	if f.Query != "" {
		pattern = "%" + adminLikeEscaper.Replace(f.Query) + "%"
	}
	offset := (f.Page - 1) * AdminPageSize
	rows, err := r.db.Query(ctx, adminMatchSelect+`
		WHERE ($1 = '' OR m.status = $1)
		  AND ($2 = '' OR m.kind = $2)
		  AND ($3 = '' OR m.game ILIKE $3 ESCAPE '\'
		               OR m.note ILIKE $3 ESCAPE '\'
		               OR s.name ILIKE $3 ESCAPE '\'
		               OR COALESCE(cs.name, '') ILIKE $3 ESCAPE '\'
		               OR u.username ILIKE $3 ESCAPE '\'
		               OR u.display_name ILIKE $3 ESCAPE '\')
		ORDER BY m.created_at DESC, m.id
		LIMIT $4 OFFSET $5`, f.Status, f.Kind, pattern, AdminPageSize+1, offset)
	if err != nil {
		return AdminMatchPage{}, fmt.Errorf("listar partidas admin: %w", err)
	}
	items, err := pgx.CollectRows(rows, scanAdminMatchRow)
	if err != nil {
		return AdminMatchPage{}, fmt.Errorf("ler partidas admin: %w", err)
	}
	hasMore := len(items) > AdminPageSize
	if hasMore {
		items = items[:AdminPageSize]
	}
	if items == nil {
		items = []AdminMatchRow{}
	}
	return AdminMatchPage{Items: items, HasMore: hasMore}, nil
}

// AdminDetail devolve a partida com os lugares preenchidos.
func (r *AdminRepository) AdminDetail(ctx context.Context, id string) (AdminMatchDetail, error) {
	rows, err := r.db.Query(ctx, adminMatchSelect+` WHERE m.id = $1::uuid`, id)
	if err != nil {
		return AdminMatchDetail{}, fmt.Errorf("detalhe partida admin: %w", err)
	}
	row, err := pgx.CollectExactlyOneRow(rows, scanAdminMatchRow)
	if errors.Is(err, pgx.ErrNoRows) {
		return AdminMatchDetail{}, ErrNotFound
	}
	if err != nil {
		return AdminMatchDetail{}, fmt.Errorf("detalhe partida admin: %w", err)
	}
	seatsMap, err := NewRepository(r.db).seatViews(ctx, []string{id})
	if err != nil {
		return AdminMatchDetail{}, err
	}
	seats := seatsMap[id]
	if seats == nil {
		seats = []SeatView{}
	}
	return AdminMatchDetail{AdminMatchRow: row, Seats: seats}, nil
}

// DeleteMatch remove a partida (os lugares caem por ON DELETE CASCADE).
func (r *AdminRepository) DeleteMatch(ctx context.Context, id string) error {
	tag, err := r.db.Exec(ctx, `DELETE FROM sej_matches WHERE id = $1::uuid`, id)
	if err != nil {
		return fmt.Errorf("apagar partida: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

func scanAdminMatchRow(row pgx.CollectableRow) (AdminMatchRow, error) {
	var r AdminMatchRow
	var chalID *string
	var chalName string
	var chalIcon *string
	err := row.Scan(
		&r.ID, &r.Kind, &r.Status, &r.Game, &r.Note, &r.TeamSize, &r.StartsAt, &r.CreatedAt,
		&r.Server.ID, &r.Server.Name, &r.Server.IconURL,
		&chalID, &chalName, &chalIcon,
		&r.ChannelName,
		&r.Creator.ID, &r.Creator.Username, &r.Creator.DisplayName, &r.Creator.AvatarURL,
		&r.SeatsTaken, &r.SeatsPlaceholder,
	)
	if chalID != nil {
		r.Challenger = &ServerRef{ID: *chalID, Name: chalName, IconURL: chalIcon}
	}
	return r, err
}
