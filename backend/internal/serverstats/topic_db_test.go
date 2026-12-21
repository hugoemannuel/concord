package serverstats

import (
	"context"
	"reflect"
	"slices"
	"testing"

	"gin-quickstart/backend/internal/permission"
)

// topic abre um tópico (num fórum, um post) no canal.
func (w *world) topic(serverID, parentID, owner, name string) string {
	w.t.Helper()
	var id string
	if err := w.db.QueryRow(w.ctx, `INSERT INTO channels (id, server_id, name, created_by, type, parent_id)
		VALUES (gen_random_uuid(), $1, $2, $3, 'topic', $4) RETURNING id::text`, serverID, name, owner, parentID).Scan(&id); err != nil {
		w.t.Fatal(err)
	}
	return id
}

// O tópico é uma linha de channels, mas nas estatísticas quem existe é o canal
// pai: a mensagem conta nele, o piso de pessoas é o dele e quem o vê é que vê o
// número. Vale no fechamento do dia e no preenchimento do passado.
func TestMensagemDeTopicoContaNoCanalPai(t *testing.T) {
	w := newWorld(t)
	gente := w.users(6)
	dona := gente[0]
	s := w.server(dona, "2026-03-01T12:00:00-03:00")
	w.exec(`INSERT INTO roles (server_id, name, permissions, is_default) VALUES ($1, '@everyone', $2, TRUE)`, s, permission.DefaultEveryone)
	geral, ideias := w.channel(s, dona, "geral", "text"), w.channel(s, dona, "ideias", "forum")
	quieto := w.channel(s, dona, "quieto", "text")
	secreto := w.channel(s, dona, "secreto", "text")
	w.exec(`INSERT INTO channel_overwrites (channel_id, target_type, target_id, deny) VALUES ($1, 'member', $2, $3)`, secreto, gente[1], permission.ViewChannel)
	for _, id := range gente[1:] {
		w.join(s, id, "2026-03-02T09:00:00-03:00")
	}
	papo, posts := w.topic(s, geral, dona, "papo"), []string{w.topic(s, ideias, dona, "post 1"), w.topic(s, ideias, dona, "post 2")}
	poucos, escondido := w.topic(s, quieto, dona, "poucos"), w.topic(s, secreto, dona, "escondido")

	for i, id := range gente {
		// Três no canal e três só no tópico: juntos passam do piso, separados não.
		w.message([]string{geral, papo}[i%2], id, "2026-03-10T10:00:00-03:00")
		w.message(posts[i%2], id, "2026-03-10T11:00:00-03:00")
		w.message(escondido, id, "2026-03-10T12:00:00-03:00")
	}
	w.message(papo, dona, "2026-03-10T10:30:00-03:00")
	w.message(poucos, dona, "2026-03-10T10:30:00-03:00")

	for name, run := range map[string]func(){
		"fechamento": func() { w.closeDay("2026-03-10", true) },
		"preenchimento": func() {
			w.exec(`UPDATE server_stats_state SET closed_through = $1`, date("2026-03-20")) // dentro dos 90 dias que guardam pessoas
			w.fillDay("2026-03-10")
		},
	} {
		t.Run(name, func(t *testing.T) {
			w.t = t
			w.exec(`DELETE FROM server_stats_people WHERE server_id = $1`, s)
			w.exec(`DELETE FROM server_stats_channels WHERE server_id = $1`, s)
			run()

			if n := w.count(`SELECT COUNT(*) FROM server_stats_channels sc JOIN channels c ON c.id = sc.channel_id
				WHERE sc.server_id = $1 AND c.parent_id IS NOT NULL`, s); n != 0 {
				t.Errorf("%d tópicos viraram canal nas estatísticas", n)
			}
			if got := w.day(s, "2026-03-10"); got.Messages != 20 || got.Active != 6 {
				t.Errorf("dia = %+v, quer 20 mensagens e 6 pessoas (cada uma uma vez)", got)
			}
			want := []ChannelUse{
				{ID: geral, Name: "geral", Type: "text", People: 6, Messages: 7},
				{ID: ideias, Name: "ideias", Type: "forum", People: 6, Messages: 6},
				{ID: secreto, Name: "secreto", Type: "text", People: 6, Messages: 6},
			}
			if got := w.usedChannels(s, dona); !reflect.DeepEqual(got, want) {
				t.Errorf("dona vê %+v, quer %+v", got, want)
			}
			if got := w.usedChannels(s, gente[1]); !reflect.DeepEqual(got, want[:2]) {
				t.Errorf("quem não vê o canal não vê os tópicos dele: %+v", got)
			}
		})
	}
}

// usedChannels: a lista da tela para a pessoa, com as permissões de verdade.
func (w *world) usedChannels(serverID, userID string) []ChannelUse {
	w.t.Helper()
	snap, err := permission.PermissionService(permission.PermissionRepository(w.db)).Snapshot(context.Background(), serverID)
	if err != nil {
		w.t.Fatal(err)
	}
	visible := []string{}
	for id := range snap.VisibleChannels(userID) {
		visible = append(visible, id)
	}
	slices.Sort(visible)
	used, err := NewReportRepository(w.db).channels(w.ctx, serverID, span{date("2026-03-10"), date("2026-03-10")}, visible)
	if err != nil {
		w.t.Fatal(err)
	}
	return used
}
