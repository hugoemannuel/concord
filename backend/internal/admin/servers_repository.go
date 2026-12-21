package admin

import (
	"context"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// ServersRepository: consultas dos servidores para o painel (só leitura).
type ServersRepository struct {
	db *pgxpool.Pool
}

func NewServersRepository(db *pgxpool.Pool) *ServersRepository {
	return &ServersRepository{db: db}
}

// serverFilter: o WHERE de cada tipo de busca. E-mail procura pelo do dono.
var serverFilter = map[searchKind]string{
	searchAll:   `$1 = ''`,
	searchID:    `s.id = $1::uuid`,
	searchEmail: `lower(o.email) = lower($1)`,
	searchText:  `(s.name ILIKE $1 ESCAPE '\' OR o.username ILIKE $1 ESCAPE '\')`,
}

const serverColumns = `
	s.id::text, s.name, COALESCE(s.icon_url, ''),
	o.id::text, o.username, o.display_name, COALESCE(o.avatar_url, ''),
	(SELECT count(*) FROM server_members m WHERE m.server_id = s.id), l.level, s.created_at`

const serverFrom = `
	FROM servers s
	JOIN users o ON o.id = s.owner_id
	LEFT JOIN server_levels l ON l.server_id = s.id`

// Search: uma página da busca, dos servidores mais novos para os mais antigos.
func (r *ServersRepository) Search(ctx context.Context, s search, page int) ([]ServerRow, bool, error) {
	rows, err := r.db.Query(ctx, `SELECT `+serverColumns+serverFrom+`
		WHERE `+serverFilter[s.kind]+`
		ORDER BY s.created_at DESC, s.id
		LIMIT $2 OFFSET $3`, s.arg, PageSize+1, (page-1)*PageSize)
	if err != nil {
		return nil, false, err
	}
	list, err := pgx.CollectRows(rows, scanServerRow)
	if err != nil {
		return nil, false, err
	}
	list, more := pageOf(list, PageSize)
	return list, more, nil
}

func scanServerRow(row pgx.CollectableRow) (ServerRow, error) {
	var s ServerRow
	err := row.Scan(&s.ID, &s.Name, &s.IconURL, &s.Owner.ID, &s.Owner.Username, &s.Owner.DisplayName,
		&s.Owner.AvatarURL, &s.Members, &s.Level, &s.CreatedAt)
	return s, err
}

// Detail: o servidor, os canais, até MembersLimit membros e os convites.
func (r *ServersRepository) Detail(ctx context.Context, id string) (ServerDetail, error) {
	var d ServerDetail
	row, err := r.db.Query(ctx, `SELECT `+serverColumns+`,
			s.invite_code IS NOT NULL,
			(SELECT count(*) FROM server_invites i WHERE i.server_id = s.id AND i.status = 'pending')
		`+serverFrom+` WHERE s.id = $1::uuid`, id)
	if err != nil {
		return d, err
	}
	d, err = pgx.CollectExactlyOneRow(row, func(row pgx.CollectableRow) (ServerDetail, error) {
		var d ServerDetail
		s := &d.ServerRow
		return d, row.Scan(&s.ID, &s.Name, &s.IconURL, &s.Owner.ID, &s.Owner.Username, &s.Owner.DisplayName,
			&s.Owner.AvatarURL, &s.Members, &s.Level, &s.CreatedAt, &d.HasInviteLink, &d.InvitesPending)
	})
	if err != nil {
		return d, notFound(err)
	}
	return r.withLists(ctx, d)
}

// withLists completa o detalhe com os canais e os membros.
func (r *ServersRepository) withLists(ctx context.Context, d ServerDetail) (ServerDetail, error) {
	var err error
	if d.Channels, err = r.channels(ctx, d.ID); err != nil {
		return d, err
	}
	d.MembersList, err = r.members(ctx, d.ID)
	return d, err
}

func (r *ServersRepository) channels(ctx context.Context, id string) ([]ServerChannel, error) {
	rows, err := r.db.Query(ctx, `
		SELECT id::text, name, type FROM channels WHERE server_id = $1::uuid AND parent_id IS NULL
		ORDER BY created_at, id LIMIT 500`, id)
	if err != nil {
		return nil, err
	}
	list, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (ServerChannel, error) {
		var c ServerChannel
		return c, row.Scan(&c.ID, &c.Name, &c.Type)
	})
	return nonNil(list), err
}

func (r *ServersRepository) members(ctx context.Context, id string) ([]ServerMember, error) {
	rows, err := r.db.Query(ctx, `
		SELECT u.id::text, u.username, u.display_name, COALESCE(u.avatar_url, ''), m.joined_at
		FROM server_members m JOIN users u ON u.id = m.user_id
		WHERE m.server_id = $1::uuid
		ORDER BY m.joined_at, u.id LIMIT $2`, id, MembersLimit)
	if err != nil {
		return nil, err
	}
	list, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (ServerMember, error) {
		var m ServerMember
		return m, row.Scan(&m.ID, &m.Username, &m.DisplayName, &m.AvatarURL, &m.JoinedAt)
	})
	return nonNil(list), err
}
