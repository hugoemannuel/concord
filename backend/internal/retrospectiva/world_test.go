package retrospectiva

import (
	"context"
	"os"
	"strings"
	"testing"
	"time"

	"gin-quickstart/backend/internal/badge"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Num Postgres de verdade (TEST_DATABASE_URL, banco descartável).
type world struct {
	t   *testing.T
	db  *pgxpool.Pool
	ctx context.Context
}

func newWorld(t *testing.T) *world {
	t.Helper()
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL não definido")
	}
	db, err := database.Connect(url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(db.Close)
	if err := database.Migrate(db, "../../migrations"); err != nil {
		t.Fatal(err)
	}
	w := &world{t: t, db: db, ctx: context.Background()}
	w.exec(`DELETE FROM retrospectiva_contadores`)
	return w
}

func (w *world) exec(sql string, args ...any) {
	w.t.Helper()
	if _, err := w.db.Exec(w.ctx, sql, args...); err != nil {
		w.t.Fatalf("%s: %v", sql, err)
	}
}

func (w *world) user(createdAt string) string {
	w.t.Helper()
	id := uuid.NewString()
	name := "rt" + strings.ReplaceAll(id, "-", "")[:12]
	w.exec(`INSERT INTO users (id, username, display_name, email, password_hash, created_at, email_verified_at)
		VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x', $3, now())`, id, name, at(createdAt))
	w.t.Cleanup(func() { w.db.Exec(w.ctx, `DELETE FROM users WHERE id = $1`, id) })
	return id
}

func (w *world) name(userID string) (n string) {
	w.db.QueryRow(w.ctx, `SELECT display_name FROM users WHERE id = $1`, userID).Scan(&n)
	return n
}

func (w *world) server(owner, name string, members ...string) string {
	w.t.Helper()
	id := uuid.NewString()
	w.exec(`INSERT INTO servers (id, name, owner_id) VALUES ($1, $2, $3)`, id, name, owner)
	w.t.Cleanup(func() { w.db.Exec(w.ctx, `DELETE FROM servers WHERE id = $1`, id) })
	w.exec(`INSERT INTO roles (id, server_id, name, permissions, is_default) VALUES ($1, $1, '@everyone', $2, true)`, id, permission.ViewChannel)
	for _, m := range append(members, owner) {
		w.exec(`INSERT INTO server_members (server_id, user_id) VALUES ($1, $2)`, id, m)
	}
	return id
}

func (w *world) channel(serverID, owner, name, kind string) string {
	w.t.Helper()
	id := uuid.NewString()
	w.exec(`INSERT INTO channels (id, server_id, name, created_by, type) VALUES ($1, $2, $3, $4, $5)`, id, serverID, name, owner, kind)
	return id
}

func (w *world) dm(a, b string) string {
	w.t.Helper()
	id := uuid.NewString()
	w.exec(`INSERT INTO conversations (id, user_a_id, user_b_id) VALUES ($1, LEAST($2::uuid, $3::uuid), GREATEST($2::uuid, $3::uuid))`, id, a, b)
	w.t.Cleanup(func() { w.db.Exec(w.ctx, `DELETE FROM conversations WHERE id = $1`, id) })
	return id
}

// say: n mensagens de userID, uma por segundo a partir de sentAt, no canal ou na DM.
func (w *world) say(userID, room, sentAt string, n int) (ids []string) {
	w.t.Helper()
	for i := range n {
		id := uuid.NewString()
		w.exec(`INSERT INTO messages (id, author_id, channel_id, conversation_id, content, created_at)
			VALUES ($1, $2, (SELECT id FROM channels WHERE id = $3), (SELECT id FROM conversations WHERE id = $3), 'oi', $4)`,
			id, userID, room, at(sentAt).Add(time.Duration(i)*time.Second))
		w.t.Cleanup(func() { w.db.Exec(w.ctx, `DELETE FROM messages WHERE id = $1`, id) })
		ids = append(ids, id)
	}
	return ids
}

func (w *world) react(userID, messageID, emoji, when string) {
	w.t.Helper()
	w.exec(`INSERT INTO message_reactions (message_id, user_id, emoji, created_at) VALUES ($1, $2, $3, $4)`, messageID, userID, emoji, at(when))
}

// call: uma call de canal ou de DM encerrada; join põe alguém nela.
func (w *world) call(room, owner, from, to string) string {
	w.t.Helper()
	id := uuid.NewString()
	w.exec(`INSERT INTO calls (id, type, channel_id, server_id, conversation_id, initiator_id, status, started_at, ended_at)
		SELECT $1, CASE WHEN c.id IS NULL THEN 'dm' ELSE 'channel' END, c.id, c.server_id,
			CASE WHEN c.id IS NULL THEN $2::uuid END, $3, 'ended', $4, $5
		FROM (SELECT 1) x LEFT JOIN channels c ON c.id = $2`, id, room, owner, at(from), at(to))
	return id
}

func (w *world) join(callID, userID, from string, to any) {
	w.t.Helper()
	if s, ok := to.(string); ok {
		to = at(s)
	}
	w.exec(`INSERT INTO call_participants (call_id, user_id, joined_at, left_at) VALUES ($1, $2, $3, $4)`, callID, userID, at(from), to)
}

func (w *world) stats(userID string, voice, longest, stream, gifts int64) {
	w.t.Helper()
	w.exec(`INSERT INTO user_levels (user_id, xp, voice_seconds) VALUES ($1, 1000, $2)
		ON CONFLICT (user_id) DO UPDATE SET xp = 1000, voice_seconds = $2`, userID, voice)
	w.exec(`INSERT INTO user_badge_stats (user_id, longest_session_seconds, stream_seconds, gifts_caught) VALUES ($1, $2, $3, $4)
		ON CONFLICT (user_id) DO UPDATE SET longest_session_seconds = $2, stream_seconds = $3, gifts_caught = $4`, userID, longest, stream, gifts)
}

type noBadges struct{}

func (noBadges) Own(context.Context, string) ([]badge.Badge, error) { return nil, nil }

func (w *world) service(now string) *Service {
	s := NewService(NewRepository(w.db), noBadges{}, permission.PermissionService(permission.PermissionRepository(w.db)), nil)
	s.now = func() time.Time { return at(now) }
	return s
}

func (w *world) story(userID, now string) *Story {
	w.t.Helper()
	r, err := w.service(now).Report(w.ctx, userID)
	if err != nil {
		w.t.Fatal(err)
	}
	return r.Story
}
