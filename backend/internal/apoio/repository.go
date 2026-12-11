package apoio

import (
	"gin-quickstart/backend/internal/rankprivacy"

	"context"
	"errors"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// contaReal: não é bot nem convidado e confirmou o e-mail (a mesma regra dos
// badges sociais, mais o convidado).
const contaReal = `NOT u.is_bot AND NOT u.is_guest AND u.email_verified_at IS NOT NULL`

type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

// Eligibility: por que a pessoa não pode apoiar ("" = pode).
func (r *Repository) Eligibility(ctx context.Context, userID string) (string, error) {
	var bot, guest, verified bool
	err := r.db.QueryRow(ctx, `SELECT is_bot, is_guest, email_verified_at IS NOT NULL FROM users WHERE id = $1`, userID).
		Scan(&bot, &guest, &verified)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", ErrNotEligible
	}
	return blockedReason(bot, guest, verified), err
}

func blockedReason(bot, guest, verified bool) string {
	switch {
	case bot:
		return BlockedBot
	case guest:
		return BlockedGuest
	case !verified:
		return BlockedEmail
	}
	return ""
}

// CountPending: Pix da pessoa ainda esperando pagamento e não vencidos.
func (r *Repository) CountPending(ctx context.Context, campaign, userID string, now time.Time) (int, error) {
	var n int
	err := r.db.QueryRow(ctx, `
		SELECT COUNT(*) FROM apoio_doacoes
		WHERE campanha = $1 AND user_id = $2 AND status = 'pending' AND expira_em > $3`,
		campaign, userID, now).Scan(&n)
	return n, err
}

func (r *Repository) InsertDonation(ctx context.Context, d Donation) error {
	_, err := r.db.Exec(ctx, `
		INSERT INTO apoio_doacoes (id, campanha, user_id, valor_centavos, status, payment_id, qr_code, qr_base64, expira_em, criado_em)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
		d.ID, d.Campaign, d.UserID, d.AmountCents, d.Status, d.PaymentID, d.QRCode, d.QRBase64, d.ExpiresAt, d.CreatedAt)
	return err
}

const donationCols = `id::text, campanha, COALESCE(user_id::text, ''), valor_centavos, status, COALESCE(payment_id, ''), qr_code, qr_base64, expira_em, criado_em, pago_em`

func scanDonation(row pgx.Row) (Donation, error) {
	var d Donation
	err := row.Scan(&d.ID, &d.Campaign, &d.UserID, &d.AmountCents, &d.Status, &d.PaymentID, &d.QRCode, &d.QRBase64, &d.ExpiresAt, &d.CreatedAt, &d.PaidAt)
	return d, err
}

func (r *Repository) Donation(ctx context.Context, id string) (Donation, error) {
	if uuid.Validate(id) != nil {
		return Donation{}, ErrNotFound
	}
	d, err := scanDonation(r.db.QueryRow(ctx, `SELECT `+donationCols+` FROM apoio_doacoes WHERE id = $1`, id))
	if errors.Is(err, pgx.ErrNoRows) {
		return Donation{}, ErrNotFound
	}
	return d, err
}

func (r *Repository) DonationByPayment(ctx context.Context, paymentID string) (Donation, error) {
	d, err := scanDonation(r.db.QueryRow(ctx, `SELECT `+donationCols+` FROM apoio_doacoes WHERE payment_id = $1`, paymentID))
	if errors.Is(err, pgx.ErrNoRows) {
		return Donation{}, ErrNotFound
	}
	return d, err
}

// UpdateStatus muda o status só se ele avança (CanMove), numa linha só:
// dois avisos ao mesmo tempo não aplicam a mesma mudança duas vezes. O
// pago_em da primeira aprovação fica.
func (r *Repository) UpdateStatus(ctx context.Context, id, status string, paidAt *time.Time) (bool, error) {
	from := AllowedFrom(status)
	if len(from) == 0 {
		return false, nil
	}
	tag, err := r.db.Exec(ctx, `
		UPDATE apoio_doacoes SET status = $2, pago_em = COALESCE(pago_em, $3)
		WHERE id = $1 AND status = ANY($4::text[])`, id, status, paidAt, from)
	return tag.RowsAffected() > 0, err
}

// Totals: a soma aprovada de cada conta real na campanha (até until, se
// dado), com o momento do último Pix que formou a soma.
func (r *Repository) Totals(ctx context.Context, campaign string, until *time.Time) ([]Total, error) {
	rows, err := r.db.Query(ctx, `
		SELECT d.user_id::text, SUM(d.valor_centavos)::int, MAX(d.pago_em)
		FROM apoio_doacoes d JOIN users u ON u.id = d.user_id
		WHERE d.campanha = $1 AND d.status = 'approved' AND d.pago_em IS NOT NULL
		  AND ($2::timestamptz IS NULL OR d.pago_em <= $2) AND `+contaReal+`
		GROUP BY d.user_id`, campaign, until)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (Total, error) {
		var t Total
		err := row.Scan(&t.UserID, &t.TotalCents, &t.ReachedAt)
		return t, err
	})
}

func (r *Repository) Profiles(ctx context.Context, ids []string) (map[string]RankEntry, error) {
	out := make(map[string]RankEntry, len(ids))
	if len(ids) == 0 {
		return out, nil
	}
	rows, err := r.db.Query(ctx, `
		SELECT u.id::text, u.username, COALESCE(u.display_name, ''), COALESCE(u.avatar_url, ''), NOT `+rankprivacy.Column("u")+`
		FROM users u WHERE u.id = ANY($1::uuid[])`, ids)
	if err != nil {
		return nil, err
	}
	entries, err := pgx.CollectRows(rows, scanEntry)
	for _, e := range entries {
		out[e.UserID] = e
	}
	return out, err
}

func scanEntry(row pgx.CollectableRow) (RankEntry, error) {
	var e RankEntry
	err := row.Scan(&e.UserID, &e.Username, &e.DisplayName, &e.AvatarURL, &e.Hidden)
	return e, err
}

// PendingSince: Pix da campanha ainda pendentes criados desde since (o
// fechamento confere no provedor antes de calcular).
func (r *Repository) PendingSince(ctx context.Context, campaign string, since time.Time) ([]Donation, error) {
	rows, err := r.db.Query(ctx, `SELECT `+donationCols+` FROM apoio_doacoes WHERE campanha = $1 AND status = 'pending' AND criado_em >= $2`, campaign, since)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (Donation, error) { return scanDonation(row) })
}

func (r *Repository) ClosedAt(ctx context.Context, campaign string) (*time.Time, error) {
	var at time.Time
	err := r.db.QueryRow(ctx, `SELECT fechada_em FROM apoio_campanhas WHERE campanha = $1`, campaign).Scan(&at)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &at, nil
}

// MarkClosed grava o fechamento; false se já estava fechada.
func (r *Repository) MarkClosed(ctx context.Context, campaign string, at time.Time) (bool, error) {
	tag, err := r.db.Exec(ctx, `INSERT INTO apoio_campanhas (campanha, fechada_em) VALUES ($1, $2) ON CONFLICT DO NOTHING`, campaign, at)
	return tag.RowsAffected() > 0, err
}

// Winners: o top 10 gravado na badge (vaga de conta excluída fica de fora).
func (r *Repository) Winners(ctx context.Context, campaign string) ([]RankEntry, error) {
	rows, err := r.db.Query(ctx, `
		SELECT u.id::text, u.username, COALESCE(u.display_name, ''), COALESCE(u.avatar_url, ''), c.posicao, NOT `+rankprivacy.Column("u")+`
		FROM badge_coracao c JOIN users u ON u.id = c.user_id
		WHERE c.campanha = $1 ORDER BY c.posicao`, campaign)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (RankEntry, error) {
		var e RankEntry
		err := row.Scan(&e.UserID, &e.Username, &e.DisplayName, &e.AvatarURL, &e.Position, &e.Hidden)
		return e, err
	})
}
