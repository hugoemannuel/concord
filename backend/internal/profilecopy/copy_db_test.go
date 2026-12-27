package profilecopy

import (
	"context"
	"os"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/memberprofile"
	"gin-quickstart/backend/internal/platform/database"
	"gin-quickstart/backend/internal/relationship"
	"gin-quickstart/backend/internal/savedprofile"
	"gin-quickstart/backend/internal/user"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Copiar num Postgres de verdade (TEST_DATABASE_URL, banco descartável).

type quietEvents struct{}

func (quietEvents) PublishUserUpdate(user.PublicProfile)             {}
func (quietEvents) SetUserStatus(string, string)                     {}
func (quietEvents) EffectiveStatus(string) string                    { return "online" }
func (quietEvents) StatusFor(context.Context, string, string) string { return "online" }

func copyDB(t *testing.T) *pgxpool.Pool {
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
	return db
}

func person(t *testing.T, db *pgxpool.Pool, set string, args ...any) string {
	t.Helper()
	ctx := context.Background()
	id := uuid.NewString()
	name := "t" + strings.ReplaceAll(id, "-", "")[:12]
	if _, err := db.Exec(ctx, `INSERT INTO users (id, username, display_name, email, password_hash) VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x')`, id, name); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { db.Exec(ctx, `DELETE FROM users WHERE id = $1`, id) })
	if _, err := db.Exec(ctx, `UPDATE users SET `+set+` WHERE id = $1`, append([]any{id}, args...)...); err != nil {
		t.Fatal(err)
	}
	return id
}

func TestDBCopiaSoAPersonalizacao(t *testing.T) {
	db := copyDB(t)
	ctx := context.Background()
	hers, mine := "/api/profile-media/"+uuid.NewString(), "/api/profile-media/"+uuid.NewString()
	// A faixa dela é o próprio banner.
	source := person(t, db, `display_name = 'Ana', bio = 'dela', banner_url = $2, nameplate_mode = 'banner', banner_color = '#112233',
		name_font = 'default', name_effect = 'neon', name_colors = '{#ff0000}', profile_border = 'neon', profile_border_colors = '{#00ff00}',
		profile_effect = 'snow', avatar_decoration_id = 'fumaca_neon'`, hers)
	me := person(t, db, `display_name = 'Eu', bio = 'minha', banner_url = $2, avatar_url = $2, nameplate_url = $2, nameplate_mode = 'custom'`, mine)

	users := user.UserRepository(db)
	svc := NewService(user.NewProfileService(users, quietEvents{}, relationship.NewRepository(db)), nil)
	got, old, err := svc.Copy(ctx, me, Source{UserID: source})
	if err != nil {
		t.Fatal(err)
	}
	if text(got.NameplateURL) != hers || text(got.BannerColor) != "#112233" || text(got.AvatarDecorationID) != "fumaca_neon" ||
		got.NameStyle.Effect != "neon" || got.ProfileTheme.Border != "neon" || got.ProfileTheme.Effect != "snow" {
		t.Errorf("personalização = %+v", got)
	}
	if got.DisplayName != "Eu" || got.Bio != "minha" || text(got.AvatarURL) != mine || text(got.BannerURL) != mine {
		t.Errorf("nome, bio, foto e banner são meus: %+v", got)
	}
	if text(old) != mine {
		t.Errorf("faixa que saiu = %s", text(old))
	}

	// A dona trocou de banner: o arquivo continua no disco por minha causa.
	if _, _, err := users.SetBanner(ctx, source, nil); err != nil {
		t.Fatal(err)
	}
	if used, err := savedprofile.NewRepository(db).MediaInUse(ctx, hers); err != nil || !used {
		t.Errorf("faixa copiada em uso = %v, %v", used, err)
	}

	// Agora ela está sem faixa: fico sem também, e a imagem que eu tinha continua guardada.
	if got, _, err = svc.Copy(ctx, me, Source{UserID: source}); err != nil {
		t.Fatal(err)
	}
	if got.NameplateURL != nil || got.NameplateMode != "off" || text(got.NameplateCustomURL) != hers {
		t.Errorf("sem faixa = %s (%s), guardada %s", text(got.NameplateURL), got.NameplateMode, text(got.NameplateCustomURL))
	}
}

func TestDBCopiaOPerfilDoServidor(t *testing.T) {
	db := copyDB(t)
	source := person(t, db, `banner_color = '#112233'`)
	me := person(t, db, `banner_color = '#000000'`)
	server := uuid.NewString()
	ctx := context.Background()
	for _, sql := range []string{
		`INSERT INTO servers (id, name, owner_id) VALUES ($1, 's', $2)`,
		`INSERT INTO server_members (server_id, user_id) VALUES ($1, $2)`,
		`INSERT INTO server_member_profiles (server_id, user_id, banner_color) VALUES ($1, $2, '#445566')`,
	} {
		if _, err := db.Exec(ctx, sql, server, source); err != nil {
			t.Fatal(err)
		}
	}
	t.Cleanup(func() { db.Exec(ctx, `DELETE FROM servers WHERE id = $1`, server) })

	svc := NewService(user.NewProfileService(user.UserRepository(db), quietEvents{}, relationship.NewRepository(db)), openDoor{memberprofile.NewRepository(db)})
	got, _, err := svc.Copy(ctx, me, Source{UserID: source, ServerID: server})
	if err != nil || text(got.BannerColor) != "#445566" {
		t.Fatalf("cor = %+v, %v", got, err)
	}
}

// openDoor lê o perfil do servidor sem conferir se quem pede é membro (isso é do
// memberprofile.Service, testado lá).
type openDoor struct{ repo *memberprofile.Repository }

func (o openDoor) Seen(ctx context.Context, serverID, _, userID string) (memberprofile.Overrides, error) {
	return o.repo.Find(ctx, serverID, userID)
}
