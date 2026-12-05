package palpite

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Repository guarda os palpites (palpites, palpite_apostas) e o razão de
// pontos (points.go e settle.go).
type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

const uniqueViolation = "23505"

// Create grava um palpite novo. Já existe um ativo na mesma live:
// ErrAlreadyActive (o índice único decide, mesmo com dois pedidos juntos).
func (r *Repository) Create(ctx context.Context, p Palpite) error {
	_, err := r.db.Exec(ctx, `
		INSERT INTO palpites (id, call_id, sharer_id, opener_id, pergunta, opcao_a, opcao_b, modo, status, fecha_em, criado_em,
			riot_conta, riot_puuid, riot_plataforma)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'open', $9, $10, $11, $12, $13)`,
		p.ID, p.CallID, p.SharerID, p.OpenerID, p.Question, p.OptionA, p.OptionB, string(p.Mode), p.ClosesAt, p.CreatedAt,
		p.RiotLabel, p.RiotPUUID, p.RiotPlatform)
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == uniqueViolation {
		return ErrAlreadyActive
	}
	return err
}

// palpiteSelect: o palpite com os totais por opção.
const palpiteSelect = `
	SELECT p.id::text, p.call_id::text, COALESCE(p.sharer_id::text, ''), COALESCE(p.opener_id::text, ''),
		p.pergunta, p.opcao_a, p.opcao_b, p.modo, p.status, p.vencedora, p.fecha_em, p.criado_em,
		COALESCE(SUM(a.pontos) FILTER (WHERE a.opcao = 'a'), 0), COALESCE(SUM(a.pontos) FILTER (WHERE a.opcao = 'b'), 0),
		COUNT(a.user_id) FILTER (WHERE a.opcao = 'a' AND a.pontos > 0), COUNT(a.user_id) FILTER (WHERE a.opcao = 'b' AND a.pontos > 0),
		p.travado_em, p.resolvido_em, p.live_acabou_em, p.riot_conta, p.riot_puuid, p.riot_plataforma,
		p.riot_partida, p.riot_inicio, p.riot_conferido_em, p.riot_espera_ate, p.riot_espera_seg
	FROM palpites p LEFT JOIN palpite_apostas a ON a.palpite_id = p.id`

func scanPalpite(row pgx.Row) (Palpite, error) {
	var p Palpite
	var waitedSec int
	err := row.Scan(&p.ID, &p.CallID, &p.SharerID, &p.OpenerID, &p.Question, &p.OptionA, &p.OptionB, &p.Mode, &p.Status,
		&p.Winner, &p.ClosesAt, &p.CreatedAt, &p.TotalA, &p.TotalB, &p.CountA, &p.CountB,
		&p.LockedAt, &p.SettledAt, &p.LiveEndedAt, &p.RiotLabel, &p.RiotPUUID, &p.RiotPlatform, &p.RiotMatch, &p.RiotStarted, &p.RiotChecked,
		&p.RiotWaitUntil, &waitedSec)
	p.RiotWaited = time.Duration(waitedSec) * time.Second
	if errors.Is(err, pgx.ErrNoRows) {
		return Palpite{}, ErrNotFound
	}
	return p, err
}

func (r *Repository) Get(ctx context.Context, id string) (Palpite, error) {
	if uuid.Validate(id) != nil {
		return Palpite{}, ErrNotFound
	}
	return scanPalpite(r.db.QueryRow(ctx, palpiteSelect+` WHERE p.id = $1 GROUP BY p.id`, id))
}

// ListForCall: os ativos da call e os encerrados depois de since, do mais
// novo para o mais velho.
func (r *Repository) ListForCall(ctx context.Context, callID string, since time.Time) ([]Palpite, error) {
	if uuid.Validate(callID) != nil {
		return nil, nil
	}
	return r.list(ctx, palpiteSelect+`
		WHERE p.call_id = $1 AND (p.status IN ('open', 'locked') OR p.resolvido_em > $2)
		GROUP BY p.id ORDER BY p.criado_em DESC`, callID, since)
}

// Active: todos os palpites abertos ou travados (o tick).
func (r *Repository) Active(ctx context.Context) ([]Palpite, error) {
	return r.list(ctx, palpiteSelect+` WHERE p.status IN ('open', 'locked') GROUP BY p.id ORDER BY p.criado_em`)
}

func (r *Repository) list(ctx context.Context, sql string, args ...any) ([]Palpite, error) {
	rows, err := r.db.Query(ctx, sql, args...)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (Palpite, error) { return scanPalpite(row) })
}

// MyBets: a aposta da pessoa em cada um destes palpites, com a escolha do
// excesso, o que voltou na trava e o que ela já recebeu de volta no fim
// (prêmio ou devolução). Kept e Returned são os de depois da trava (aberto,
// o serviço refaz com os totais de agora).
func (r *Repository) MyBets(ctx context.Context, userID string, ids []string) (map[string]MyBet, error) {
	rows, err := r.db.Query(ctx, `
		SELECT a.palpite_id::text, a.opcao, a.pontos, a.manter, a.devolvido, COALESCE((
			SELECT SUM(l.pontos) FROM palpite_pontos_lancamentos l
			WHERE l.user_id = a.user_id AND l.palpite_id = a.palpite_id AND l.tipo IN ('premio', 'devolucao')), 0)
		FROM palpite_apostas a WHERE a.user_id = $1 AND a.palpite_id = ANY($2::uuid[])`, userID, ids)
	if err != nil {
		return nil, err
	}
	out := map[string]MyBet{}
	for rows.Next() {
		var id string
		var b MyBet
		var keep bool
		if err := rows.Scan(&id, &b.Option, &b.Points, &keep, &b.Returned, &b.Payout); err != nil {
			rows.Close()
			return nil, err
		}
		b.Excess, b.Staked, b.Kept = excessOf(keep), b.Points+b.Returned, b.Points
		out[id] = b
	}
	return out, rows.Err()
}

// Pool: as apostas de cada um destes palpites (as que ainda têm pontos).
func (r *Repository) Pool(ctx context.Context, ids []string) (map[string][]Bet, error) {
	rows, err := r.db.Query(ctx, `
		SELECT palpite_id::text, user_id::text, opcao, pontos, manter FROM palpite_apostas
		WHERE palpite_id = ANY($1::uuid[]) AND pontos > 0 ORDER BY palpite_id, user_id`, ids)
	if err != nil {
		return nil, err
	}
	out := map[string][]Bet{}
	for rows.Next() {
		var id string
		var b Bet
		if err := rows.Scan(&id, &b.UserID, &b.Option, &b.Points, &b.Keep); err != nil {
			rows.Close()
			return nil, err
		}
		out[id] = append(out[id], b)
	}
	return out, rows.Err()
}

// SetLiveEnded marca (ou limpa, com nil) quando a live do palpite acabou.
func (r *Repository) SetLiveEnded(ctx context.Context, id string, at *time.Time) error {
	_, err := r.db.Exec(ctx, `UPDATE palpites SET live_acabou_em = $2 WHERE id = $1`, id, at)
	return err
}

// SetMatch grava a partida da Riot achada para o palpite; os palpites
// fecham em closesAt se for antes da janela.
func (r *Repository) SetMatch(ctx context.Context, id, ref string, started, closesAt time.Time) error {
	_, err := r.db.Exec(ctx, `
		UPDATE palpites SET riot_partida = $2, riot_inicio = $3, fecha_em = LEAST(fecha_em, $4) WHERE id = $1`,
		id, ref, started, closesAt)
	return err
}

// TouchRiot marca a última conferência na Riot.
func (r *Repository) TouchRiot(ctx context.Context, id string, at time.Time) error {
	_, err := r.db.Exec(ctx, `UPDATE palpites SET riot_conferido_em = $2 WHERE id = $1`, id, at)
	return err
}

// WaitRiot: limite de taxa da Riot; sem consultar até until, e d soma no
// total esperado.
func (r *Repository) WaitRiot(ctx context.Context, id string, until time.Time, d time.Duration) error {
	_, err := r.db.Exec(ctx, `
		UPDATE palpites SET riot_espera_ate = $2, riot_espera_seg = riot_espera_seg + $3 WHERE id = $1`,
		id, until, int(d.Round(time.Second)/time.Second))
	return err
}

// Account: bot, convidado e e-mail confirmado.
func (r *Repository) Account(ctx context.Context, userID string) (Account, error) {
	if uuid.Validate(userID) != nil {
		return Account{}, ErrNotFound
	}
	var a Account
	err := r.db.QueryRow(ctx, `SELECT is_bot, is_guest, email_verified_at IS NOT NULL FROM users WHERE id = $1`, userID).
		Scan(&a.IsBot, &a.IsGuest, &a.EmailVerified)
	if errors.Is(err, pgx.ErrNoRows) {
		return Account{}, ErrNotFound
	}
	return a, err
}

// RealAccounts: quais destes são contas reais (nem bot, nem convidado, com
// e-mail confirmado). Serve ao cache de contas reais do tick.
func (r *Repository) RealAccounts(ctx context.Context, userIDs []string) (map[string]bool, error) {
	rows, _ := r.db.Query(ctx, `
		SELECT id::text FROM users
		WHERE id = ANY($1::uuid[]) AND NOT is_bot AND NOT is_guest AND email_verified_at IS NOT NULL`, userIDs)
	ids, err := pgx.CollectRows(rows, pgx.RowTo[string])
	if err != nil {
		return nil, fmt.Errorf("contas reais: %w", err)
	}
	out := make(map[string]bool, len(ids))
	for _, id := range ids {
		out[id] = true
	}
	return out, nil
}
