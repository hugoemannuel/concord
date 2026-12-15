package apoio

import (
	"context"
	"time"

	"gin-quickstart/backend/internal/rankprivacy"

	"github.com/jackc/pgx/v5"
)

// Supporters: cada conta real com doação aprovada na campanha (até until, se
// dado): soma, quantos Pix, o primeiro e o último pagamento. Para o time.
func (r *Repository) Supporters(ctx context.Context, campaign string, until *time.Time) ([]Supporter, error) {
	rows, err := r.db.Query(ctx, `
		SELECT u.id::text, u.username, COALESCE(u.display_name, ''), COALESCE(u.avatar_url, ''),
		       SUM(d.valor_centavos)::int, COUNT(*)::int, MIN(d.pago_em), MAX(d.pago_em), NOT `+rankprivacy.Column("u")+`
		FROM apoio_doacoes d JOIN users u ON u.id = d.user_id
		WHERE d.campanha = $1 AND d.status = 'approved' AND d.pago_em IS NOT NULL
		  AND ($2::timestamptz IS NULL OR d.pago_em <= $2) AND `+contaReal+`
		GROUP BY u.id
		ORDER BY SUM(d.valor_centavos) DESC, MAX(d.pago_em)
		LIMIT $3`, campaign, until, supportersLimit)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (Supporter, error) {
		var s Supporter
		err := row.Scan(&s.UserID, &s.Username, &s.DisplayName, &s.AvatarURL, &s.TotalCents, &s.Donations, &s.FirstAt, &s.LastAt, &s.Hidden)
		return s, err
	})
}
