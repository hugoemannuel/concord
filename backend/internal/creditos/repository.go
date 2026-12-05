package creditos

import (
	"context"
	"errors"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Repository guarda recargas (creditos_recargas), o razão
// (creditos_lancamentos) e o saldo (creditos_saldos). O que mexe no saldo
// fica em ledger.go.
type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

// Account: o que decide se a conta pode recarregar.
type Account struct {
	IsBot, IsGuest, EmailVerified bool
}

// Committed é o resultado de um Commit: o dono (vazio se a conta foi
// excluída), se o status mudou, o status atual (e o motivo, se mudou), os
// lançamentos que entraram de fato e o saldo depois deles. CreditedTo é de
// quem é o razão que recebeu os lançamentos (o dono, ou quem ganhou o
// presente; vazio sem conta) e Balance é o saldo dele. CreditedCents é
// quanto da recarga entrou no saldo depois do Commit.
type Committed struct {
	UserID        string
	CreditedTo    string
	StatusChanged bool
	Status        Status
	Reason        string
	Inserted      []Entry
	Balance       int64
	CreditedCents int
}

func (r *Repository) Account(ctx context.Context, userID string) (Account, error) {
	var a Account
	err := r.db.QueryRow(ctx, `SELECT is_bot, is_guest, email_verified_at IS NOT NULL FROM users WHERE id = $1`, userID).
		Scan(&a.IsBot, &a.IsGuest, &a.EmailVerified)
	if errors.Is(err, pgx.ErrNoRows) {
		return Account{}, ErrNotFound
	}
	return a, err
}

// CreateTopUp grava a recarga pendente, ainda sem cobrança no provedor (com
// o beneficiário e a mensagem, se é presente, e o meio escolhido, se já se
// sabe: o pagamento que entra depois não o troca).
func (r *Repository) CreateTopUp(ctx context.Context, t TopUp) error {
	created := t.CreatedAt
	if created.IsZero() {
		created = time.Now()
	}
	_, err := r.db.Exec(ctx, `
		INSERT INTO creditos_recargas (id, user_id, provedor, valor_centavos, status, expira_em, criado_em, beneficiario_id, presente, mensagem, metodo)
		VALUES ($1, $2, $3, $4, 'pending', $5, $6, NULLIF($7, '')::uuid, $8, $9, NULLIF($10, ''))`,
		t.ID, t.UserID, t.Provider, t.AmountCents, t.ExpiresAt, created, t.BeneficiaryID, t.Gift, t.GiftMessage, t.Method)
	return err
}

// SetCharge grava a cobrança criada no provedor (ch.ExpiresAt é o prazo
// final da recarga).
func (r *Repository) SetCharge(ctx context.Context, id string, ch Charge) error {
	_, err := r.db.Exec(ctx, `
		UPDATE creditos_recargas SET provedor_ref = $2, url = $3, pay = $4, expira_em = $5, fatura_ref = NULLIF($6, ''), pix = $7
		WHERE id = $1`,
		id, ch.Ref, ch.URL, ch.Pay, ch.ExpiresAt, ch.InvoiceRef, ch.Pix)
	return err
}

// SetProviderRef troca a cobrança da recarga (pagamento novo na mesma
// fatura da NOWPayments).
func (r *Repository) SetProviderRef(ctx context.Context, id, ref string) error {
	_, err := r.db.Exec(ctx, `UPDATE creditos_recargas SET provedor_ref = $2 WHERE id = $1`, id, ref)
	return err
}

const topUpCols = `id::text, COALESCE(user_id::text, ''), provedor, COALESCE(provedor_ref, ''), COALESCE(fatura_ref, ''), COALESCE(pagamento_ref, ''),
	valor_centavos, status, motivo, COALESCE(metodo, ''), estornado_centavos, url, pay, pix, expira_em, criado_em, pago_em, conferido_em,
	COALESCE(beneficiario_id::text, ''), presente, mensagem, creditado_centavos`

// giftNameCol: o nome de quem ganha o presente (vazio sem presente ou sem
// a conta), para a lista de pendentes.
const giftNameCol = `, COALESCE((SELECT COALESCE(NULLIF(u.display_name, ''), u.username) FROM users u
	WHERE u.id = creditos_recargas.beneficiario_id), '')`

func scanTopUp(row pgx.Row) (TopUp, error) {
	return scanTopUpWith(row)
}

// scanTopUpWith: scanTopUp com colunas a mais no fim (extra).
func scanTopUpWith(row pgx.Row, extra ...any) (TopUp, error) {
	var t TopUp
	dest := []any{&t.ID, &t.UserID, &t.Provider, &t.ProviderRef, &t.InvoiceRef, &t.PaymentRef, &t.AmountCents, &t.Status, &t.Reason, &t.Method,
		&t.RefundedCents, &t.URL, &t.Pay, &t.Pix, &t.ExpiresAt, &t.CreatedAt, &t.PaidAt, &t.CheckedAt, &t.BeneficiaryID, &t.Gift, &t.GiftMessage,
		&t.CreditedCents}
	err := row.Scan(append(dest, extra...)...)
	if errors.Is(err, pgx.ErrNoRows) {
		return TopUp{}, ErrNotFound
	}
	return t, err
}

func (r *Repository) TopUp(ctx context.Context, id string) (TopUp, error) {
	if uuid.Validate(id) != nil {
		return TopUp{}, ErrNotFound
	}
	return scanTopUp(r.db.QueryRow(ctx, `SELECT `+topUpCols+` FROM creditos_recargas WHERE id = $1`, id))
}

func (r *Repository) TopUpByProviderRef(ctx context.Context, provider, ref string) (TopUp, error) {
	return scanTopUp(r.db.QueryRow(ctx, `SELECT `+topUpCols+` FROM creditos_recargas WHERE provedor = $1 AND provedor_ref = $2`, provider, ref))
}

func (r *Repository) TopUpByPaymentRef(ctx context.Context, ref string) (TopUp, error) {
	return scanTopUp(r.db.QueryRow(ctx, `SELECT `+topUpCols+` FROM creditos_recargas WHERE pagamento_ref = $1`, ref))
}

// CountPending: as pendentes da pessoa ainda no prazo (a vencida, mesmo sem
// conferir, não trava uma recarga nova).
func (r *Repository) CountPending(ctx context.Context, userID string, now time.Time) (int, error) {
	var n int
	err := r.db.QueryRow(ctx, `SELECT COUNT(*) FROM creditos_recargas
		WHERE user_id = $1 AND status = 'pending' AND expira_em > $2`, userID, now).Scan(&n)
	return n, err
}

// PendingOf: as recargas pendentes da pessoa, da mais nova para a mais
// velha, com o nome de quem ganha (presente).
func (r *Repository) PendingOf(ctx context.Context, userID string) ([]TopUp, error) {
	rows, err := r.db.Query(ctx, `SELECT `+topUpCols+giftNameCol+` FROM creditos_recargas
		WHERE user_id = $1 AND status = 'pending' ORDER BY criado_em DESC`, userID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (TopUp, error) {
		var name string
		t, err := scanTopUpWith(row, &name)
		t.GiftToName = name
		return t, err
	})
}

// PartialOf: as recargas da pessoa em que chegou menos (cripto) criadas
// depois de since, da mais nova para a mais velha: as que falharam e as que
// entraram pela metade (até o pagamento completar).
func (r *Repository) PartialOf(ctx context.Context, userID string, since time.Time) ([]TopUp, error) {
	return r.topUps(ctx, `SELECT `+topUpCols+` FROM creditos_recargas
		WHERE user_id = $1 AND motivo = 'partial' AND criado_em > $2
			AND (status = 'failed' OR (status = 'paid' AND creditado_centavos < valor_centavos))
		ORDER BY criado_em DESC`, userID, since)
}

// DuePending: pendentes cujo prazo passou (a reconferência): as criadas nas
// últimas 2 h a cada rodada; as em cripto e as sem cobrança (órfãs), até 7
// dias, no máximo a cada 30 min. A conferida há mais tempo vem antes.
func (r *Repository) DuePending(ctx context.Context, now time.Time, limit int) ([]TopUp, error) {
	return r.topUps(ctx, `SELECT `+topUpCols+` FROM creditos_recargas
		WHERE status = 'pending' AND expira_em < $1
			AND (criado_em > $2 OR (
				(provedor = 'nowpayments' OR provedor_ref IS NULL) AND criado_em > $3
				AND (conferido_em IS NULL OR conferido_em < $4)))
		ORDER BY conferido_em NULLS FIRST, criado_em LIMIT $5`,
		now, now.Add(-reconcileWindow), now.Add(-slowWindow), now.Add(-slowEvery), limit)
}

// DueSettled: pagas ou em disputa nos últimos 120 dias, não conferidas nas
// últimas 24 h, a conferida há mais tempo primeiro (a varredura).
func (r *Repository) DueSettled(ctx context.Context, now time.Time, limit int) ([]TopUp, error) {
	return r.topUps(ctx, `SELECT `+topUpCols+` FROM creditos_recargas
		WHERE status IN ('paid', 'disputed') AND pago_em > $1
			AND (conferido_em IS NULL OR conferido_em < $2)
		ORDER BY conferido_em NULLS FIRST, pago_em LIMIT $3`,
		now.Add(-settledWindow), now.Add(-settledEvery), limit)
}

// DuePartial: em cripto, falhas por chegar menos criadas nos últimos 7
// dias e não conferidas nos últimos 30 min, a conferida há mais tempo
// primeiro (o acerto: na próxima conferência entra o proporcional).
func (r *Repository) DuePartial(ctx context.Context, now time.Time, limit int) ([]TopUp, error) {
	return r.topUps(ctx, `SELECT `+topUpCols+` FROM creditos_recargas
		WHERE status = 'failed' AND motivo = 'partial' AND provedor = 'nowpayments' AND criado_em > $1
			AND (conferido_em IS NULL OR conferido_em < $2)
		ORDER BY conferido_em NULLS FIRST, criado_em LIMIT $3`,
		now.Add(-slowWindow), now.Add(-slowEvery), limit)
}

func (r *Repository) topUps(ctx context.Context, sql string, args ...any) ([]TopUp, error) {
	rows, err := r.db.Query(ctx, sql, args...)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (TopUp, error) { return scanTopUp(row) })
}

// Touch marca quando a recarga foi conferida no provedor.
func (r *Repository) Touch(ctx context.Context, id string, at time.Time) error {
	_, err := r.db.Exec(ctx, `UPDATE creditos_recargas SET conferido_em = $2 WHERE id = $1`, id, at)
	return err
}

// EntryKeys: as chaves dos lançamentos que já existem para a recarga.
func (r *Repository) EntryKeys(ctx context.Context, topUpID string) (map[string]bool, error) {
	rows, err := r.db.Query(ctx, `SELECT chave FROM creditos_lancamentos WHERE recarga_id = $1`, topUpID)
	if err != nil {
		return nil, err
	}
	keys, err := pgx.CollectRows(rows, pgx.RowTo[string])
	out := make(map[string]bool, len(keys))
	for _, k := range keys {
		out[k] = true
	}
	return out, err
}

// Balance: o saldo da pessoa (0 se ela nunca teve lançamento).
func (r *Repository) Balance(ctx context.Context, userID string) (int64, error) {
	var b int64
	err := r.db.QueryRow(ctx, `SELECT COALESCE((SELECT saldo_centavos FROM creditos_saldos WHERE user_id = $1), 0)`, userID).Scan(&b)
	return b, err
}

// entryCols e entryFrom: um lançamento com o método da recarga que o gerou
// e a contraparte (nula se a conta dela foi excluída).
const (
	entryCols = `l.id, l.tipo, l.valor_centavos, COALESCE(l.recarga_id::text, ''), l.chave, l.descricao,
		COALESCE(r.metodo, ''), COALESCE(l.contraparte_id::text, ''), u.id::text, COALESCE(u.username, ''),
		COALESCE(u.display_name, ''), COALESCE(u.avatar_url, ''), l.mensagem, l.criado_em,
		COALESCE(l.chave = 'recarga:' || r.id::text AND l.valor_centavos < r.valor_centavos, FALSE)`
	entryFrom = ` FROM creditos_lancamentos l
		LEFT JOIN creditos_recargas r ON r.id = l.recarga_id
		LEFT JOIN users u ON u.id = l.contraparte_id`
)

func scanEntry(row pgx.Row) (Entry, error) {
	var e Entry
	var peerID *string
	var peer Peer
	err := row.Scan(&e.ID, &e.Kind, &e.AmountCents, &e.TopUpID, &e.Key, &e.Description, &e.Method, &e.CounterpartID,
		&peerID, &peer.Username, &peer.DisplayName, &peer.AvatarURL, &e.Message, &e.CreatedAt, &e.Partial)
	if peerID != nil {
		peer.ID = *peerID
		e.Peer = &peer
	}
	return e, err
}

// Entries: o extrato, do mais novo para o mais velho; before 0 = do
// começo.
func (r *Repository) Entries(ctx context.Context, userID string, before int64, limit int) ([]Entry, error) {
	rows, err := r.db.Query(ctx, `SELECT `+entryCols+entryFrom+`
		WHERE l.user_id = $1 AND ($2 = 0 OR l.id < $2)
		ORDER BY l.id DESC LIMIT $3`, userID, before, limit)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (Entry, error) {
		e, err := scanEntry(row)
		e.UserID = userID
		return e, err
	})
}
