package botapp

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct{ db *pgxpool.Pool }

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

// botColumns e scanBot andam juntos. A chave privada não está aqui de propósito.
const botColumns = `b.user_id::text, u.username, u.display_name, u.avatar_url, u.banner_url, u.banner_color, u.bio,
	b.description, b.reads_messages, b.default_permissions, b.listing = 'approved',
	(SELECT count(*) FROM bot_installs i WHERE i.bot_id = b.user_id), b.created_at,
	b.owner_id::text, o.display_name, b.visibility, b.listing, b.listing_note, b.interactions_url,
	b.interactions_disabled_at, b.interactions_error, b.public_key,
	u.suspended_at IS NOT NULL OR o.id IS NULL OR o.suspended_at IS NOT NULL OR NOT o.active, b.updated_at`

// botFrom: o bot de webhook não tem linha em bots, então nunca aparece aqui.
const botFrom = ` FROM bots b JOIN users u ON u.id = b.user_id LEFT JOIN users o ON o.id = b.owner_id `

func scanBot(row pgx.CollectableRow) (Bot, error) {
	var b Bot
	var key []byte
	var ownerName *string
	err := row.Scan(&b.ID, &b.Username, &b.Name, &b.AvatarURL, &b.BannerURL, &b.AccentColor, &b.Bio,
		&b.Description, &b.ReadsMessages, &b.DefaultPermissions, &b.Verified, &b.ServerCount, &b.CreatedAt,
		&b.OwnerID, &ownerName, &b.Visibility, &b.Listing, &b.ListingNote, &b.InteractionsURL,
		&b.InteractionsDisabledAt, &b.InteractionsError, &key, &b.Suspended, &b.UpdatedAt)
	b.PublicKey = key
	b.Owner = ownerOf(b.OwnerID, ownerName)
	return b, err
}

func (r *Repository) Get(ctx context.Context, id string) (Bot, error) {
	rows, err := r.db.Query(ctx, `SELECT `+botColumns+botFrom+`WHERE b.user_id = $1`, id)
	if err != nil {
		return Bot{}, err
	}
	b, err := pgx.CollectExactlyOneRow(rows, scanBot)
	if errors.Is(err, pgx.ErrNoRows) {
		return Bot{}, ErrNotFound
	}
	return b, err
}

func (r *Repository) list(ctx context.Context, where string, args ...any) ([]Bot, error) {
	rows, err := r.db.Query(ctx, `SELECT `+botColumns+botFrom+where, args...)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, scanBot)
}

func (r *Repository) ListByOwner(ctx context.Context, ownerID string) ([]Bot, error) {
	return r.list(ctx, `WHERE b.owner_id = $1 ORDER BY b.created_at LIMIT 100`, ownerID)
}

// directoryLimit: a vitrine mostra os mais usados; quem procura um certo busca.
const directoryLimit = 50

// Directory: bots públicos e aprovados que batem com a busca, dos mais usados
// para os menos usados.
func (r *Repository) Directory(ctx context.Context, query string) ([]Bot, error) {
	return r.list(ctx, `
		WHERE b.listing = 'approved' AND b.visibility = 'public' AND u.suspended_at IS NULL
		AND o.active AND o.suspended_at IS NULL
		AND ($1 = '' OR strpos(lower(u.display_name || ' ' || u.username || ' ' || b.description), lower($1)) > 0)
		ORDER BY 12 DESC, b.created_at LIMIT $2`, query, directoryLimit)
}

// PendingListings: a fila do time.
func (r *Repository) PendingListings(ctx context.Context) ([]Bot, error) {
	return r.list(ctx, `WHERE b.listing = 'pending' ORDER BY b.updated_at LIMIT $1`, directoryLimit)
}

// lockAndCount trava a linha e só então conta: num comando só, a contagem usaria o
// retrato de antes da espera, e pedidos juntos passariam do limite.
func lockAndCount(ctx context.Context, tx pgx.Tx, lock, count, id string) (n int, err error) {
	var locked int
	if err := tx.QueryRow(ctx, lock, id).Scan(&locked); err != nil {
		return 0, err
	}
	err = tx.QueryRow(ctx, count, id).Scan(&n)
	return n, err
}

// newBot é o que Create grava.
type newBot struct {
	ID, OwnerID, Username, Name, Description string
	PublicKey, PrivateKey                    []byte
	Permissions                              int64
}

// Create grava o usuário e o bot juntos. ErrTooMany acima do limite do dono;
// ErrUsernameTaken se o @ já existe.
func (r *Repository) Create(ctx context.Context, in newBot) error {
	err := pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		count, err := lockAndCount(ctx, tx, `SELECT 1 FROM users WHERE id = $1 FOR UPDATE`, `SELECT count(*) FROM bots WHERE owner_id = $1`, in.OwnerID)
		if err != nil {
			return fmt.Errorf("dono do bot: %w", err)
		}
		if count >= MaxPerOwner {
			return ErrTooMany
		}
		// Sem senha que abra (não é um hash) e com um e-mail que não existe.
		if _, err := tx.Exec(ctx, `
			INSERT INTO users (id, username, display_name, email, password_hash, is_bot, bot_kind, friend_request_policy, announce_birthday, show_in_rankings)
			VALUES ($1, $2, $3, $4, '!', TRUE, 'app', 'nobody', FALSE, FALSE)`,
			in.ID, in.Username, in.Name, "bot+"+in.ID+"@bots.invalid"); err != nil {
			return err
		}
		_, err = tx.Exec(ctx, `
			INSERT INTO bots (user_id, owner_id, description, public_key, private_key, default_permissions)
			VALUES ($1, $2, $3, $4, $5, $6)`, in.ID, in.OwnerID, in.Description, in.PublicKey, in.PrivateKey, in.Permissions)
		return err
	})
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == "23505" {
		return ErrUsernameTaken
	}
	return err
}

// Discard apaga um bot que acabou de nascer e não chegou a existir para ninguém.
func (r *Repository) Discard(ctx context.Context, id string) error {
	_, err := r.db.Exec(ctx, `DELETE FROM users WHERE id = $1 AND bot_kind = 'app'`, id)
	return err
}

// Update grava os campos de bots (nil não mexe).
func (r *Repository) Update(ctx context.Context, id string, p Patch, listing *string) error {
	tag, err := r.db.Exec(ctx, `
		UPDATE bots SET
			description = COALESCE($2, description),
			visibility = COALESCE($3, visibility),
			reads_messages = COALESCE($4, reads_messages),
			default_permissions = COALESCE($5, default_permissions),
			interactions_url = CASE WHEN $6::text IS NULL THEN interactions_url ELSE NULLIF($6, '') END,
			interactions_disabled_at = CASE WHEN $6::text IS NULL THEN interactions_disabled_at END,
			interactions_error = CASE WHEN $6::text IS NULL THEN interactions_error END,
			listing = COALESCE($7, listing),
			updated_at = now()
		WHERE user_id = $1`,
		id, p.Description, p.Visibility, p.ReadsMessages, p.DefaultPermissions, p.InteractionsURL, listing)
	if err == nil && tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return err
}

// SetListing grava o estado da vitrine se ele ainda é from (dois do time ao mesmo tempo).
func (r *Repository) SetListing(ctx context.Context, id, from, to string, note *string, reviewer *string) error {
	tag, err := r.db.Exec(ctx, `
		UPDATE bots SET listing = $3, listing_note = $4, listing_reviewed_by = COALESCE($5, listing_reviewed_by), updated_at = now()
		WHERE user_id = $1 AND listing = $2`, id, from, to, note, reviewer)
	if err == nil && tag.RowsAffected() == 0 {
		return ErrInvalidTransition
	}
	return err
}

// Names: nomes e @ destas contas (o time, que nenhum bot pode imitar).
func (r *Repository) Names(ctx context.Context, userIDs []string) ([]string, error) {
	rows, err := r.db.Query(ctx, `
		SELECT n FROM users u CROSS JOIN LATERAL (VALUES (u.username::text), (u.display_name::text)) AS v(n)
		WHERE u.id::text = ANY($1)`, userIDs)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowTo[string])
}

// Orphans: bots cujo dono excluiu a conta.
func (r *Repository) Orphans(ctx context.Context) ([]string, error) {
	return r.ids(ctx, `SELECT user_id::text FROM bots WHERE owner_id IS NULL LIMIT 100`)
}

// BlockedByOwner: bots de um dono suspenso ou inativo.
func (r *Repository) BlockedByOwner(ctx context.Context, ownerID string) ([]string, error) {
	return r.ids(ctx, `
		SELECT b.user_id::text FROM bots b JOIN users o ON o.id = b.owner_id
		WHERE b.owner_id = $1 AND (o.suspended_at IS NOT NULL OR NOT o.active)`, ownerID)
}

func (r *Repository) ids(ctx context.Context, sql string, args ...any) ([]string, error) {
	rows, err := r.db.Query(ctx, sql, args...)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowTo[string])
}
