package admin

import (
	"context"
	"errors"

	"gin-quickstart/backend/internal/typingstyle"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// UsersRepository: consultas das contas para o painel (só leitura; ADR 0097).
// Visitantes de call, webhooks e o "Usuário removido" ficam fora da busca.
type UsersRepository struct {
	db *pgxpool.Pool
}

func NewUsersRepository(db *pgxpool.Pool) *UsersRepository {
	return &UsersRepository{db: db}
}

// userFilter: o WHERE de cada tipo de busca ($1 = o argumento). Fixos: o
// texto digitado nunca entra no SQL.
var userFilter = map[searchKind]string{
	searchAll:   `$1 = ''`,
	searchID:    `u.id = $1::uuid`,
	searchEmail: `lower(u.email) = lower($1)`,
	searchText:  `(u.username ILIKE $1 ESCAPE '\' OR u.display_name ILIKE $1 ESCAPE '\')`,
}

// Search: uma página da busca, das contas mais novas para as mais antigas.
func (r *UsersRepository) Search(ctx context.Context, s search, page int) ([]UserRow, bool, error) {
	rows, err := r.db.Query(ctx, `
		SELECT u.id::text, u.username, u.display_name, COALESCE(u.avatar_url, ''), u.created_at,
			u.email_verified_at IS NOT NULL, u.suspended_at IS NOT NULL, u.is_bot,
			EXISTS (SELECT 1 FROM global_moderators g WHERE g.user_id = u.id)
		FROM users u
		WHERE NOT u.is_guest AND u.bot_kind IS DISTINCT FROM 'webhook' AND u.active AND `+userFilter[s.kind]+`
		ORDER BY u.created_at DESC, u.id
		LIMIT $2 OFFSET $3`, s.arg, PageSize+1, (page-1)*PageSize)
	if err != nil {
		return nil, false, err
	}
	list, err := pgx.CollectRows(rows, scanUserRow)
	if err != nil {
		return nil, false, err
	}
	list, more := pageOf(list, PageSize)
	return list, more, nil
}

func scanUserRow(row pgx.CollectableRow) (UserRow, error) {
	var u UserRow
	err := row.Scan(&u.ID, &u.Username, &u.DisplayName, &u.AvatarURL, &u.CreatedAt, &u.Verified, &u.Suspended, &u.IsBot, &u.Moderator)
	return u, err
}

// Account: a conta para o detalhe (ErrNotFound se não existe ou é visitante).
func (r *UsersRepository) Account(ctx context.Context, id string) (UserDetail, error) {
	var d UserDetail
	var phraseID, customText string
	err := r.db.QueryRow(ctx, `
		SELECT u.id::text, u.username, u.display_name, COALESCE(u.avatar_url, ''), u.email, u.email_verified_at,
			u.created_at, u.suspended_at, NOT u.active, u.is_bot, COALESCE(u.bot_kind = 'app', FALSE),
			EXISTS (SELECT 1 FROM dev_badge_users d WHERE d.user_id = u.id),
			EXISTS (SELECT 1 FROM global_moderators g WHERE g.user_id = u.id),
			COALESCE(u.banner_url, '') <> '', COALESCE(u.bio, ''), COALESCE(u.status_text, ''),
			COALESCE(u.note_music->>'title', ''),
			COALESCE(ts.phrase_id, ''), COALESCE(ts.custom_text, '')
		FROM users u
		LEFT JOIN typing_styles ts ON ts.user_id = u.id
		WHERE u.id = $1::uuid AND NOT u.is_guest`, id).
		Scan(&d.ID, &d.Username, &d.DisplayName, &d.AvatarURL, &d.Email, &d.EmailVerifiedAt,
			&d.CreatedAt, &d.SuspendedAt, &d.Removed, &d.IsBot, &d.CommunityBot, &d.Founder, &d.Moderator,
			&d.Profile.HasBanner, &d.Profile.Bio, &d.Profile.StatusText, &d.Profile.NoteMusic, &phraseID, &customText)
	d.Profile.HasAvatar = d.AvatarURL != ""
	d.Profile.TypingPhrase = (typingstyle.Style{PhraseID: phraseID, Text: customText}).Phrase()
	return d, notFound(err)
}

// Target: o que as travas das ações precisam (ErrNotFound se não existe).
func (r *UsersRepository) Target(ctx context.Context, id string) (Target, error) {
	var t Target
	err := r.db.QueryRow(ctx, `
		SELECT is_bot, COALESCE(bot_kind = 'app', FALSE), NOT active, email_verified_at IS NOT NULL
		FROM users WHERE id = $1::uuid AND NOT is_guest`, id).Scan(&t.IsBot, &t.CommunityBot, &t.Removed, &t.Verified)
	return t, notFound(err)
}

// serversShown: servidores listados no detalhe da conta.
const serversShown = 50

// Servers: os servidores de que a conta participa (até serversShown) e o total.
func (r *UsersRepository) Servers(ctx context.Context, id string) ([]UserServer, int, error) {
	rows, err := r.db.Query(ctx, `
		SELECT s.id::text, s.name, s.owner_id = $1::uuid, count(*) OVER ()
		FROM server_members m JOIN servers s ON s.id = m.server_id
		WHERE m.user_id = $1::uuid
		ORDER BY lower(s.name), s.id LIMIT $2`, id, serversShown)
	if err != nil {
		return nil, 0, err
	}
	total := 0
	list, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (UserServer, error) {
		var s UserServer
		return s, row.Scan(&s.ID, &s.Name, &s.Owner, &total)
	})
	return nonNil(list), total, err
}

// Badges: o maior tier de cada categoria conquistada (sem o nome: o service põe).
func (r *UsersRepository) Badges(ctx context.Context, id string) ([]UserBadge, error) {
	rows, err := r.db.Query(ctx, `
		SELECT category, max(tier) FROM user_badges WHERE user_id = $1::uuid
		GROUP BY category ORDER BY category`, id)
	if err != nil {
		return nil, err
	}
	list, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (UserBadge, error) {
		var b UserBadge
		return b, row.Scan(&b.Category, &b.Tier)
	})
	return nonNil(list), err
}

// LastDevice: a última abertura do app nos últimos 14 dias (nil se nenhuma).
func (r *UsersRepository) LastDevice(ctx context.Context, id string) (*DeviceAccess, error) {
	var d DeviceAccess
	err := r.db.QueryRow(ctx, `
		SELECT app_version, os, target, last_seen_at FROM device_sessions
		WHERE user_id = $1::uuid ORDER BY last_seen_at DESC LIMIT 1`, id).
		Scan(&d.AppVersion, &d.OS, &d.Target, &d.LastSeenAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &d, nil
}

// notFound: nenhuma linha vira ErrNotFound.
func notFound(err error) error {
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrNotFound
	}
	return err
}
