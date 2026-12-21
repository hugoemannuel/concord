package channelcategory

import (
	"encoding/json"
	"net/http"
	"strings"
	"testing"

	"github.com/google/uuid"
)

// O app de antes do fórum não pode vê-lo nem estragar a ordem de quem vê: o que
// ele não conhece não aparece e, ao gravar, fica onde estava.
func TestAppAntigoNaoVeOForumNemMexeNele(t *testing.T) {
	s := newSecurityScene(t)
	first := s.newChannel("geral", "text", "")
	forum := s.newChannel("ideias", "forum", "")
	last := s.newChannel("fim", "text", "")
	topic := uuid.NewString()
	s.exec(`INSERT INTO channels (id, server_id, name, type, parent_id, created_by) VALUES ($1, $2, 'papo', 'topic', $3, $4)`, topic, s.server, first, s.users["dono"])
	s.perms.InvalidateServer(s.server)

	s.assertHidden("dono", forum, "ideias", topic, "papo")
	for _, path := range []string{"/categories", "/channels"} {
		body := s.request("dono", http.MethodGet, path+"?include=forum", "").Body.String()
		if !strings.Contains(body, forum) || strings.Contains(body, topic) {
			t.Errorf("%s para o app novo: o fórum aparece, o tópico não: %s", path, body)
		}
	}

	// O app antigo inverte os dois que vê.
	layout := s.layoutOf("dono")
	layout.Channels[0].Position, layout.Channels[1].Position = 1, 0
	write, _ := json.Marshal(LayoutWrite{Revision: layout.Revision, Categories: []string{}, Channels: layout.Channels})
	s.want(200, s.request("dono", http.MethodPut, "/categories/layout", string(write)))

	var full Layout
	w := s.request("dono", http.MethodGet, "/categories?include=forum", "")
	if err := json.Unmarshal(w.Body.Bytes(), &full); err != nil {
		t.Fatal(err)
	}
	got := []string{}
	for _, placement := range full.Channels {
		got = append(got, placement.ChannelID)
	}
	if strings.Join(got, " ") != strings.Join([]string{last, forum, first}, " ") {
		t.Errorf("o fórum fica no meio: %v", got)
	}

	// As rotas de canal não mexem em tópico.
	for _, method := range []string{http.MethodPut, http.MethodDelete} {
		s.want(404, s.request("dono", method, "/channels/"+topic, `{"name":"x"}`))
	}
	s.want(404, s.request("dono", http.MethodPut, "/categories/channels/"+topic, `{}`))
}
