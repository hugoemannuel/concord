package salinhasemjogo

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository {
	return &Repository{db: db}
}

const matchColumns = `m.id, m.kind, m.audience, m.server_id, m.channel_id, m.created_by, m.game, m.note,
	m.starts_at, m.team_size, m.status, m.challenger_server_id, m.created_at, m.origin`

func scanMatch(row pgx.Row) (Match, error) {
	var m Match
	err := row.Scan(&m.ID, &m.Kind, &m.Audience, &m.ServerID, &m.ChannelID, &m.CreatedBy, &m.Game, &m.Note,
		&m.StartsAt, &m.TeamSize, &m.Status, &m.ChallengerServerID, &m.CreatedAt, &m.Origin)
	return m, err
}

func collectMatches(rows pgx.Rows, err error) ([]Match, error) {
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []Match{}
	for rows.Next() {
		m, err := scanMatch(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, m)
	}
	return out, rows.Err()
}

// seatRows: os lugares de uma partida nova. O primeiro do lado A é de quem
// publicou; nas vagas, os "já temos" vêm logo depois.
func seatRows(m *Match, filled int) []Seat {
	creator := m.CreatedBy
	seats := []Seat{{Side: SideA, Position: 0, UserID: &creator}}
	for i := 1; i < m.TeamSize; i++ {
		seats = append(seats, Seat{Side: SideA, Position: i, Placeholder: m.Kind == KindVagas && i <= filled})
	}
	if m.Kind == KindDuelo {
		for i := 0; i < m.TeamSize; i++ {
			seats = append(seats, Seat{Side: SideB, Position: i})
		}
	}
	return seats
}

// Create grava a partida e os lugares numa transação.
func (r *Repository) Create(ctx context.Context, m *Match, filled int) error {
	return pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		return createMatchTx(ctx, tx, m, filled)
	})
}

func createMatchTx(ctx context.Context, tx pgx.Tx, m *Match, filled int) error {
	if err := insertMatch(ctx, tx, m); err != nil {
		return err
	}
	return insertSeats(ctx, tx, m, filled)
}

func insertMatch(ctx context.Context, tx pgx.Tx, m *Match) error {
	if _, err := tx.Exec(ctx, `
		INSERT INTO sej_matches (id, kind, audience, server_id, channel_id, created_by, game, note, starts_at, team_size, origin)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
		m.ID, m.Kind, m.Audience, m.ServerID, m.ChannelID, m.CreatedBy, m.Game, m.Note, m.StartsAt, m.TeamSize, m.Origin); err != nil {
		return fmt.Errorf("criar partida: %w", err)
	}
	return nil
}

func insertSeats(ctx context.Context, tx pgx.Tx, m *Match, filled int) error {
	for _, s := range seatRows(m, filled) {
		if _, err := tx.Exec(ctx, `
			INSERT INTO sej_seats (match_id, side, position, user_id, placeholder, claimed_at)
			VALUES ($1, $2, $3, $4, $5, CASE WHEN $4::uuid IS NULL THEN NULL ELSE now() END)`,
			m.ID, s.Side, s.Position, s.UserID, s.Placeholder); err != nil {
			return fmt.Errorf("criar lugar: %w", err)
		}
	}
	return nil
}

// Get devolve a partida e os lugares (ErrNotFound se não existe).
func (r *Repository) Get(ctx context.Context, id string) (*Match, []Seat, error) {
	m, err := scanMatch(r.db.QueryRow(ctx, `SELECT `+matchColumns+` FROM sej_matches m WHERE m.id = $1`, id))
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil, ErrNotFound
	}
	if err != nil {
		return nil, nil, fmt.Errorf("partida: %w", err)
	}
	seats, err := r.seats(ctx, id)
	return &m, seats, err
}

func (r *Repository) seats(ctx context.Context, matchID string) ([]Seat, error) {
	rows, err := r.db.Query(ctx, `
		SELECT side, position, user_id, placeholder, guest_pass_id FROM sej_seats
		WHERE match_id = $1 ORDER BY side, position`, matchID)
	if err != nil {
		return nil, fmt.Errorf("lugares: %w", err)
	}
	defer rows.Close()
	out := []Seat{}
	for rows.Next() {
		var s Seat
		if err := rows.Scan(&s.Side, &s.Position, &s.UserID, &s.Placeholder, &s.GuestPassID); err != nil {
			return nil, err
		}
		out = append(out, s)
	}
	return out, rows.Err()
}

// ListOpen: as partidas abertas e futuras de servidores participantes, sem as
// de servidores que baniram quem vê.
func (r *Repository) ListOpen(ctx context.Context, viewerID string, kind Kind, now time.Time) ([]Match, error) {
	return collectMatches(r.db.Query(ctx, `
		SELECT `+matchColumns+` FROM sej_matches m
		JOIN servers s ON s.id = m.server_id AND s.salinhas_em_jogo
		WHERE m.status = 'open' AND m.audience = 'network' AND m.kind = $2 AND m.starts_at > $3
		  AND NOT EXISTS (SELECT 1 FROM server_bans b WHERE b.server_id = m.server_id AND b.user_id = $1)
		ORDER BY m.starts_at LIMIT 100`, viewerID, kind, now))
}

// ListServer: as vagas internas abertas e futuras de um servidor.
func (r *Repository) ListServer(ctx context.Context, serverID string, now time.Time) ([]Match, error) {
	return collectMatches(r.db.Query(ctx, `
		SELECT `+matchColumns+` FROM sej_matches m
		WHERE m.server_id = $1 AND m.audience = 'server' AND m.status = 'open' AND m.starts_at > $2
		ORDER BY m.starts_at LIMIT 100`, serverID, now))
}

// ListMine: as partidas abertas em que userID tem lugar, até acabar o acesso.
func (r *Repository) ListMine(ctx context.Context, userID string, now time.Time) ([]Match, error) {
	return collectMatches(r.db.Query(ctx, `
		SELECT `+matchColumns+` FROM sej_matches m
		WHERE m.status = 'open' AND m.starts_at + $2::interval > $3
		  AND EXISTS (SELECT 1 FROM sej_seats st WHERE st.match_id = m.id AND st.user_id = $1)
		ORDER BY m.starts_at LIMIT 100`, userID, AccessAfterStart.String(), now))
}

// Claim dá a userID o primeiro lugar livre do lado. Dois pedidos ao mesmo
// tempo pelo último lugar: um ganha, o outro recebe ErrFull.
func (r *Repository) Claim(ctx context.Context, matchID string, side Side, userID string) (int, error) {
	var pos int
	err := r.db.QueryRow(ctx, `
		UPDATE sej_seats SET user_id = $3, claimed_at = now()
		WHERE (match_id, side, position) = (
			SELECT match_id, side, position FROM sej_seats
			WHERE match_id = $1 AND side = $2 AND user_id IS NULL AND NOT placeholder
			ORDER BY position LIMIT 1 FOR UPDATE SKIP LOCKED)
		RETURNING position`, matchID, side, userID).Scan(&pos)
	var pgErr *pgconn.PgError
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		return 0, ErrFull
	case errors.As(err, &pgErr) && pgErr.Code == "23505":
		return 0, ErrAlreadyIn
	case err != nil:
		return 0, fmt.Errorf("pegar lugar: %w", err)
	}
	return pos, nil
}

// SetPass guarda o acesso de visitante dado a quem pegou o lugar.
func (r *Repository) SetPass(ctx context.Context, matchID, userID, passID string) error {
	_, err := r.db.Exec(ctx, `UPDATE sej_seats SET guest_pass_id = $3 WHERE match_id = $1 AND user_id = $2`, matchID, userID, passID)
	return err
}

// Release solta o lugar de userID e devolve como ele estava (ErrNotFound se não tinha).
func (r *Repository) Release(ctx context.Context, matchID, userID string) (*Seat, error) {
	var s Seat
	err := r.db.QueryRow(ctx, `
		UPDATE sej_seats st SET user_id = NULL, guest_pass_id = NULL, claimed_at = NULL
		FROM (SELECT side, position, guest_pass_id FROM sej_seats WHERE match_id = $1 AND user_id = $2 FOR UPDATE) old
		WHERE st.match_id = $1 AND st.side = old.side AND st.position = old.position
		RETURNING old.side, old.position, old.guest_pass_id`, matchID, userID).Scan(&s.Side, &s.Position, &s.GuestPassID)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("soltar lugar: %w", err)
	}
	s.UserID = &userID
	return &s, nil
}

// SetChallenger marca o servidor que aceitou o desafio (só se ninguém aceitou).
func (r *Repository) SetChallenger(ctx context.Context, matchID, serverID string) (bool, error) {
	tag, err := r.db.Exec(ctx, `
		UPDATE sej_matches SET challenger_server_id = $2
		WHERE id = $1 AND status = 'open' AND challenger_server_id IS NULL`, matchID, serverID)
	if err != nil {
		return false, fmt.Errorf("aceitar desafio: %w", err)
	}
	return tag.RowsAffected() == 1, nil
}

// ClearChallenger desfaz o aceite: solta o lado B inteiro e devolve quem estava nele.
func (r *Repository) ClearChallenger(ctx context.Context, matchID string) ([]Seat, error) {
	var freed []Seat
	err := pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		var err error
		freed, err = clearSeats(ctx, tx, `match_id = $1 AND side = 'b'`, matchID)
		if err != nil {
			return err
		}
		_, err = tx.Exec(ctx, `UPDATE sej_matches SET challenger_server_id = NULL WHERE id = $1`, matchID)
		return err
	})
	return freed, err
}

// Cancel fecha a partida aberta e devolve os lugares ocupados por pessoas.
func (r *Repository) Cancel(ctx context.Context, matchID string) ([]Seat, error) {
	var taken []Seat
	err := pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		tag, err := tx.Exec(ctx, `UPDATE sej_matches SET status = 'cancelled' WHERE id = $1 AND status = 'open'`, matchID)
		if err != nil {
			return err
		}
		if tag.RowsAffected() == 0 {
			return ErrGone
		}
		taken, err = takenSeats(ctx, tx, matchID)
		return err
	})
	return taken, err
}

// clearSeats esvazia os lugares ocupados que batem com where e devolve como estavam.
func clearSeats(ctx context.Context, tx pgx.Tx, where, matchID string) ([]Seat, error) {
	rows, err := tx.Query(ctx, `
		UPDATE sej_seats st SET user_id = NULL, guest_pass_id = NULL, claimed_at = NULL
		FROM (SELECT side, position, user_id, guest_pass_id FROM sej_seats
		      WHERE `+where+` AND user_id IS NOT NULL FOR UPDATE) old
		WHERE st.match_id = $1 AND st.side = old.side AND st.position = old.position
		RETURNING old.side, old.position, old.user_id, old.guest_pass_id`, matchID)
	return scanTaken(rows, err)
}

func takenSeats(ctx context.Context, tx pgx.Tx, matchID string) ([]Seat, error) {
	rows, err := tx.Query(ctx, `
		SELECT side, position, user_id, guest_pass_id FROM sej_seats
		WHERE match_id = $1 AND user_id IS NOT NULL ORDER BY side, position`, matchID)
	return scanTaken(rows, err)
}

func scanTaken(rows pgx.Rows, err error) ([]Seat, error) {
	if err != nil {
		return nil, fmt.Errorf("lugares ocupados: %w", err)
	}
	defer rows.Close()
	out := []Seat{}
	for rows.Next() {
		var s Seat
		if err := rows.Scan(&s.Side, &s.Position, &s.UserID, &s.GuestPassID); err != nil {
			return nil, err
		}
		out = append(out, s)
	}
	return out, rows.Err()
}

// CountOpenBy: quantas partidas futuras e abertas userID publicou.
func (r *Repository) CountOpenBy(ctx context.Context, userID string, now time.Time) (int, error) {
	var n int
	err := r.db.QueryRow(ctx, `
		SELECT count(*) FROM sej_matches WHERE created_by = $1 AND status = 'open' AND starts_at > $2`, userID, now).Scan(&n)
	return n, err
}

// EndDue encerra as partidas abertas cujo acesso já acabou (starts_at + 3h).
func (r *Repository) EndDue(ctx context.Context, now time.Time) (int64, error) {
	tag, err := r.db.Exec(ctx, `
		UPDATE sej_matches SET status = 'ended'
		WHERE status = 'open' AND starts_at + $1::interval <= $2`, AccessAfterStart.String(), now)
	if err != nil {
		return 0, fmt.Errorf("encerrar partidas: %w", err)
	}
	return tag.RowsAffected(), nil
}

// OptIn diz se o servidor participa.
func (r *Repository) OptIn(ctx context.Context, serverID string) (bool, error) {
	var on bool
	err := r.db.QueryRow(ctx, `SELECT salinhas_em_jogo FROM servers WHERE id = $1`, serverID).Scan(&on)
	if errors.Is(err, pgx.ErrNoRows) {
		return false, ErrNotFound
	}
	return on, err
}

// SetOptIn liga ou desliga a participação.
func (r *Repository) SetOptIn(ctx context.Context, serverID string, on bool) error {
	_, err := r.db.Exec(ctx, `UPDATE servers SET salinhas_em_jogo = $2 WHERE id = $1`, serverID, on)
	return err
}

// OpenOfServer: as partidas abertas que o servidor publicou.
func (r *Repository) OpenOfServer(ctx context.Context, serverID string) ([]string, error) {
	rows, err := r.db.Query(ctx, `SELECT id FROM sej_matches WHERE server_id = $1 AND audience = 'network' AND status = 'open'`, serverID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowTo[string])
}
