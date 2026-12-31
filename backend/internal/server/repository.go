package server

import (
	"context"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct {
	db    *pgxpool.Pool
	perms PermissionCache
	// members: a lista inteira de um servidor, dividida entre pedidos iguais.
	members *sharedMemberList
}

func ServerRepository(db *pgxpool.Pool) *Repository {
	r := &Repository{
		db: db,
	}
	r.members = newSharedMemberList(r.readMembers)
	return r
}

func (r *Repository) Create(
	ctx context.Context,
	server *Server,
) error {
	return r.db.QueryRow(
		ctx,
		`
		INSERT INTO servers (
			id,
			name,
			icon_url,
			owner_id
		)
		VALUES ($1, $2, $3, $4)
		RETURNING
			id,
			name,
			icon_url,
			owner_id,
			created_at,
			updated_at
		`,
		server.ID,
		server.Name,
		server.IconURL,
		server.OwnerID,
	).Scan(
		&server.ID,
		&server.Name,
		&server.IconURL,
		&server.OwnerID,
		&server.CreatedAt,
		&server.UpdatedAt,
	)
}

const serverSelectColumns = `
			s.id,
			s.name,
			s.icon_url,
			s.owner_id,
			` + primaryChannelColumn + `,
			s.official,
			s.suspended_at,
			COALESCE(s.suspended_reason, ''),
			s.created_at,
			s.updated_at`

func scanServer(row pgx.Row, s *Server) error {
	return row.Scan(
		&s.ID,
		&s.Name,
		&s.IconURL,
		&s.OwnerID,
		&s.PrimaryChannelID,
		&s.Official,
		&s.SuspendedAt,
		&s.SuspendedReason,
		&s.CreatedAt,
		&s.UpdatedAt,
	)
}

func (r *Repository) FindByID(ctx context.Context, id string) (*Server, error) {
	s := &Server{}
	err := scanServer(r.db.QueryRow(ctx, `SELECT `+serverSelectColumns+` FROM servers s WHERE s.id = $1`, id), s)
	if err != nil {
		return nil, err
	}
	return s, nil
}

// primaryChannelColumn: o canal principal escolhido ou, sem escolha (ou se ele
// foi apagado), o canal de texto mais antigo do servidor. De propósito não
// segue a ordem da barra lateral (channels.position): reordenar canais não muda
// para onde vão os avisos. Precisa do alias "s".
const primaryChannelColumn = `COALESCE(
			s.primary_channel_id,
			(SELECT c.id FROM channels c WHERE c.server_id = s.id AND c.type = 'text' ORDER BY c.created_at, c.id LIMIT 1)
		)`

func (r *Repository) Update(ctx context.Context, id string, name string, iconURL string) error {
	_, err := r.db.Exec(
		ctx,
		`UPDATE servers SET name = $1, icon_url = $2, updated_at = NOW() WHERE id = $3`,
		name,
		iconURL,
		id,
	)
	return err
}

// SetIcon troca o ícone (nil tira) e devolve o antigo (para apagar o arquivo).
func (r *Repository) SetIcon(ctx context.Context, id string, url *string) (*string, error) {
	var old *string
	err := r.db.QueryRow(
		ctx,
		`
		UPDATE servers s SET icon_url = COALESCE($2, ''), updated_at = NOW()
		FROM (SELECT icon_url FROM servers WHERE id = $1 FOR UPDATE) prev
		WHERE s.id = $1
		RETURNING prev.icon_url
		`,
		id,
		url,
	).Scan(&old)
	return old, err
}

func (r *Repository) Delete(ctx context.Context, id string) error {
	_, err := r.db.Exec(ctx, `DELETE FROM servers WHERE id = $1`, id)
	r.invalidatePerms(id)
	return err
}

func (r *Repository) ListByUserID(ctx context.Context, userID string) ([]Server, error) {
	rows, err := r.db.Query(
		ctx,
		`SELECT `+serverSelectColumns+`
		FROM servers s
		JOIN server_members sm ON sm.server_id = s.id
		WHERE sm.user_id = $1
		ORDER BY s.name`,
		userID,
	)
	if err != nil {
		return nil, err
	}
	servers, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (Server, error) {
		var s Server
		return s, scanServer(row, &s)
	})
	if servers == nil {
		servers = []Server{}
	}
	return servers, err
}

// SharesServer: os dois estão em pelo menos um servidor em comum. O oficial, em que
// todo mundo está, só conta entre uma pessoa e um bot (ADR 0144).
func (r *Repository) SharesServer(ctx context.Context, userA string, userB string) (bool, error) {
	var shares bool
	err := r.db.QueryRow(
		ctx,
		`SELECT EXISTS (
			SELECT 1 FROM server_members a
			JOIN server_members b ON a.server_id = b.server_id
			JOIN servers s ON s.id = a.server_id
			WHERE a.user_id = $1 AND b.user_id = $2
			  AND (NOT s.official OR EXISTS (SELECT 1 FROM bots WHERE user_id IN ($1, $2)))
		)`,
		userA,
		userB,
	).Scan(&shares)
	return shares, err
}

// MutualServers: servidores em que os dois estão (cartão de perfil), sem o oficial.
func (r *Repository) MutualServers(ctx context.Context, userA string, userB string) ([]MutualServer, error) {
	rows, err := r.db.Query(
		ctx,
		`SELECT s.id, s.name, s.icon_url
		FROM servers s
		JOIN server_members a ON a.server_id = s.id AND a.user_id = $1
		JOIN server_members b ON b.server_id = s.id AND b.user_id = $2
		WHERE NOT s.official
		ORDER BY s.name`,
		userA,
		userB,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	servers := []MutualServer{}
	for rows.Next() {
		var s MutualServer
		if err := rows.Scan(&s.ID, &s.Name, &s.IconURL); err != nil {
			return nil, err
		}
		servers = append(servers, s)
	}
	return servers, rows.Err()
}
