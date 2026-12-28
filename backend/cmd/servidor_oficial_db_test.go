package main

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"slices"
	"strings"
	"testing"
	"time"

	"gin-quickstart/backend/internal/birthday"
	"gin-quickstart/backend/internal/platform/websocket"
	"gin-quickstart/backend/internal/server"
	"gin-quickstart/backend/internal/serverranking"

	"github.com/google/uuid"
)

// O servidor oficial (ADR 0144) no app inteiro e no Postgres de verdade: toda conta
// nova nasce dentro dele, e estar nele não aproxima ninguém.

type officialApp struct {
	*adultApp
	id string
}

func (w *officialApp) exec(sql string, args ...any) {
	w.t.Helper()
	if _, err := w.db.Exec(context.Background(), sql, args...); err != nil {
		w.t.Fatal(err)
	}
}

func (w *officialApp) count(sql string, args ...any) int {
	w.t.Helper()
	var n int
	if err := w.db.QueryRow(context.Background(), sql, args...).Scan(&n); err != nil {
		w.t.Fatal(err)
	}
	return n
}

// newOfficialApp: além da "Sala" do adultApp, o oficial, do "dono" e com regras.
func newOfficialApp(t *testing.T) *officialApp {
	w := &officialApp{adultApp: newAdultApp(t)}
	// Pela rota, como no app: nasce com o canal de avisos.
	w.id = w.must("dono", http.MethodPost, "/servers", map[string]any{"name": "Oficial"}, http.StatusCreated).field("id")
	t.Cleanup(func() {
		_, _ = w.db.Exec(context.Background(), `DELETE FROM servers WHERE id = $1 OR id = $2`, w.id, w.server)
	})
	// Só pode haver um: o de uma rodada interrompida sai antes.
	w.exec(`UPDATE servers SET official = (id = $1) WHERE official OR id = $1`, w.id)
	w.exec(`INSERT INTO server_boas_vindas (server_id, enabled, message, rules) VALUES ($1, TRUE, 'oi', '["Respeito"]')`, w.id)
	return w
}

// register cria a conta pela rota de verdade e guarda a sessão em nome.
func (w *officialApp) register(name string) {
	w.t.Helper()
	username := name + uuid.NewString()[:8]
	raw, _ := json.Marshal(map[string]any{"username": username, "display_name": name, "email": username + "@ex.com", "password": "senha-de-teste"})
	res, err := http.Post(w.url+"/api/auth/register", "application/json", bytes.NewReader(raw))
	if err != nil {
		w.t.Fatal(err)
	}
	defer res.Body.Close()
	var out struct {
		AccessToken string `json:"access_token"`
	}
	if err := json.NewDecoder(res.Body).Decode(&out); err != nil || res.StatusCode != http.StatusCreated {
		w.t.Fatalf("cadastro: %d %v", res.StatusCode, err)
	}
	var id string
	if err := w.db.QueryRow(context.Background(), `SELECT id::text FROM users WHERE username = $1`, username).Scan(&id); err != nil {
		w.t.Fatal(err)
	}
	w.ids[name], w.tokens[name] = id, out.AccessToken
}

type officialView struct {
	Server *struct {
		ServerID     string `json:"server_id"`
		Name         string `json:"name"`
		MemberCount  int    `json:"member_count"`
		Level        int    `json:"level"`
		IsMember     bool   `json:"is_member"`
		IntroPending bool   `json:"intro_pending"`
	} `json:"server"`
}

func (w *officialApp) view(who string) officialView {
	w.t.Helper()
	var v officialView
	if err := json.Unmarshal([]byte(w.must(who, http.MethodGet, "/official-server", nil, http.StatusOK).body), &v); err != nil {
		w.t.Fatal(err)
	}
	return v
}

// presence é o status de userID como who o vê.
func (w *officialApp) presence(who, userID string) string {
	w.t.Helper()
	body := w.must(who, http.MethodGet, "/presence?ids="+userID, nil, http.StatusOK).body
	for _, status := range []string{"online", "offline"} {
		if strings.Contains(body, `"`+status+`"`) {
			return status
		}
	}
	return body
}

func (w *officialApp) arrivals(who string) int {
	return w.count(`SELECT count(*) FROM messages m JOIN channels c ON c.id = m.channel_id
		WHERE c.server_id = $1 AND m.author_id = $2 AND m.system_kind = $3`, w.id, w.ids[who], server.WelcomeSystemKind)
}

func TestDBContaNovaNasceNoServidorOficial(t *testing.T) {
	w := newOfficialApp(t)
	w.register("novata")

	if list := w.must("novata", http.MethodGet, "/servers", nil, http.StatusOK).body; !strings.Contains(list, w.id) || !strings.Contains(list, `"official":true`) {
		t.Fatalf("a lista não traz o oficial: %s", list)
	}
	if v := w.view("novata").Server; v == nil || v.ServerID != w.id || !v.IsMember || !v.IntroPending {
		t.Fatalf("primeira abertura: %+v", v)
	}
	if n := w.count(`SELECT count(*) FROM server_notification_settings WHERE user_id = $1 AND server_id = $2 AND level = 'mentions'`, w.ids["novata"], w.id); n != 1 {
		t.Error("devia começar avisando só menções")
	}
	if w.arrivals("novata") != 0 {
		t.Error("avisou a chegada antes de a pessoa abrir o servidor")
	}

	w.must("novata", http.MethodPost, "/official-server/intro", map[string]any{"stay": true}, http.StatusOK)
	w.must("novata", http.MethodPost, "/official-server/intro", map[string]any{"stay": true}, http.StatusOK)
	if w.view("novata").Server.IntroPending {
		t.Error("a janela voltaria depois do continuar")
	}
	if n := w.arrivals("novata"); n != 1 {
		t.Errorf("avisos de chegada = %d; quer 1, mesmo com clique dobrado", n)
	}
}

// Confirmar o e-mail não é condição para participar: nem do oficial, nem dos outros.
func TestDBContaSemEmailConfirmadoParticipaDosServidores(t *testing.T) {
	w := newOfficialApp(t)
	w.register("novata")
	w.must("novata", http.MethodPost, "/servers/"+w.id+"/boas-vindas/regras", map[string]any{"version": 1}, http.StatusOK)
	var room string
	if err := w.db.QueryRow(context.Background(), `SELECT id::text FROM channels WHERE server_id = $1 AND type = 'text' LIMIT 1`, w.id).Scan(&room); err != nil {
		t.Fatal(err)
	}
	w.must("novata", http.MethodPost, "/channels/"+room+"/messages", map[string]any{"content": "oi"}, http.StatusCreated)

	code := w.must("dono", http.MethodGet, "/servers/"+w.server+"/invite-code", nil, http.StatusOK).field("code")
	if r := w.call("novata", http.MethodPost, "/invites/join", map[string]any{"code": code}); r.status >= 300 {
		t.Errorf("entrar pelo link: %d %s", r.status, r.body)
	}
	w.register("outra")
	if r := w.call("outra", http.MethodPost, "/servers/"+w.server+"/join-request", nil); r.field("code") == "email_not_verified" {
		t.Errorf("pedir para entrar: %d %s", r.status, r.body)
	}
	if r := w.call("outra", http.MethodPost, "/invites/"+uuid.NewString()+"/accept", nil); r.field("code") == "email_not_verified" {
		t.Errorf("aceitar convite: %d %s", r.status, r.body)
	}
}

func TestDBSairDoOficialEVoltarQuandoQuiser(t *testing.T) {
	w := newOfficialApp(t)
	w.register("novata")

	w.must("novata", http.MethodPost, "/official-server/intro", map[string]any{"stay": false}, http.StatusOK)
	if v := w.view("novata").Server; v.IsMember || v.IntroPending {
		t.Fatalf("depois de sair: %+v", v)
	}
	if w.arrivals("novata") != 0 {
		t.Error("quem saiu pela janela não devia ser anunciado")
	}
	for range 2 { // o clique dobrado não é erro
		w.must("novata", http.MethodPost, "/official-server/join", nil, http.StatusOK)
	}
	if v := w.view("novata").Server; !v.IsMember || v.IntroPending {
		t.Fatalf("depois de voltar: %+v", v)
	}

	w.must("dono", http.MethodPost, "/servers/"+w.id+"/bans", map[string]any{"user_id": w.ids["novata"]}, http.StatusCreated)
	if r := w.must("novata", http.MethodPost, "/official-server/join", nil, http.StatusForbidden); r.field("code") != "banned" {
		t.Errorf("banida: %s", r.body)
	}
	if r := w.call("dono", http.MethodPost, "/official-server/intro", map[string]any{"stay": false}); r.status != http.StatusBadRequest {
		t.Errorf("o dono não sai: %d %s", r.status, r.body)
	}
	if r := w.call("ana", http.MethodPost, "/official-server/intro", map[string]any{"stay": true}); r.status != http.StatusForbidden {
		t.Errorf("quem não é membro não responde à janela: %d %s", r.status, r.body)
	}
}

// Quem entrou por um convite já escolheu estar ali: nem janela, nem segunda chegada.
func TestDBQuemEntraPorConviteNaoVeAJanela(t *testing.T) {
	w := newOfficialApp(t)
	if err := w.app.serverService.Admit(context.Background(), w.id, w.ids["ana"]); err != nil {
		t.Fatal(err)
	}
	if v := w.view("ana").Server; !v.IsMember || v.IntroPending {
		t.Errorf("depois do convite: %+v", v)
	}
	w.must("ana", http.MethodPost, "/official-server/intro", map[string]any{"stay": true}, http.StatusOK)
	if n := w.arrivals("ana"); n != 1 {
		t.Errorf("avisos de chegada = %d; quer 1", n)
	}
}

func TestDBSemServidorOficialTudoSegueIgual(t *testing.T) {
	w := newOfficialApp(t)
	w.exec(`UPDATE servers SET official = FALSE WHERE id = $1`, w.id)
	w.register("novata")
	if v := w.view("novata"); v.Server != nil {
		t.Errorf("servidor próprio não tem oficial: %+v", v.Server)
	}
	if n := w.count(`SELECT count(*) FROM server_members WHERE user_id = $1`, w.ids["novata"]); n != 0 {
		t.Errorf("entrou em %d servidores", n)
	}
	w.must("novata", http.MethodPost, "/official-server/join", nil, http.StatusNotFound)
}

// Duas pessoas que só têm o oficial em comum se veem online, como em qualquer
// servidor, e podem pedir amizade. No resto são estranhas uma para a outra.
func TestDBOficialNaoContaComoServidorEmComum(t *testing.T) {
	w := newOfficialApp(t)
	ctx := context.Background()
	w.register("novata")
	w.register("outra")
	me, other := w.ids["novata"], w.ids["outra"]
	audience := websocket.NewSQLAudience(w.db)
	if ids, err := audience.Audience(ctx, me); err != nil || slices.Contains(ids, other) {
		t.Errorf("jogo e música: a outra vê (%v, %v)", ids, err)
	}
	if ids, err := audience.PresenceAudience(ctx, me); err != nil || !slices.Contains(ids, other) {
		t.Errorf("status: a outra não vê (%v, %v)", ids, err)
	}
	if got := w.presence("novata", other); got != "offline" {
		t.Errorf("status de quem saiu do app = %q", got)
	}
	w.app.hub.BotConnected(other)
	t.Cleanup(func() { w.app.hub.BotDisconnected(other) })
	profile := w.must("novata", http.MethodGet, "/users/"+other+"/profile", nil, http.StatusOK)
	if profile.field("relationship") != "official_server" || profile.field("username") == "" || profile.field("status") != "online" {
		t.Errorf("perfil: %s", profile.body)
	}
	if shares, err := w.app.serverService.SharesServer(ctx, me, other); err != nil || shares {
		t.Errorf("SharesServer = %v, %v", shares, err)
	}
	if err := w.app.friendshipService.CanDirectMessage(ctx, me, other); err == nil {
		t.Error("mandou mensagem direta para uma estranha")
	}
	if mutual, err := w.app.serverService.MutualServers(ctx, me, other); err != nil || len(mutual) != 0 {
		t.Errorf("servidores em comum = %v, %v", mutual, err)
	}
	if got := w.presence("novata", other); got != "online" {
		t.Errorf("status na lista de membros = %q; quer online", got)
	}
	// Os bots do oficial não são estranhos.
	w.exec(`INSERT INTO bots (user_id, public_key, private_key) VALUES ($1, decode(repeat('00', 32), 'hex'), decode(repeat('00', 64), 'hex'))`, other)
	for _, pair := range [][2]string{{me, other}, {other, me}} {
		if err := w.app.friendshipService.CanDirectMessage(ctx, pair[0], pair[1]); err != nil {
			t.Errorf("mensagem direta entre a pessoa e o bot do oficial: %v", err)
		}
	}
	if bot := w.must("novata", http.MethodGet, "/users/"+other+"/profile", nil, http.StatusOK); bot.field("relationship") != "shared_server" || bot.field("status") != "online" {
		t.Errorf("perfil do bot: %s", bot.body)
	}
	// Com outro servidor em comum, volta a valer a regra de sempre.
	if shares, err := w.app.serverService.SharesServer(ctx, w.ids["ana"], w.ids["bia"]); err != nil || !shares {
		t.Errorf("ana e bia dividem a Sala: %v, %v", shares, err)
	}
}

// No oficial dá para pedir amizade pelo cartão; a mensagem direta só abre depois do aceite.
func TestDBAmizadePeloOficialLiberaAMensagemDireta(t *testing.T) {
	w := newOfficialApp(t)
	w.register("novata")
	w.register("outra")
	me, other := w.ids["novata"], w.ids["outra"]
	profile := func(who, id string) reply {
		return w.must(who, http.MethodGet, "/users/"+id+"/profile", nil, http.StatusOK)
	}
	openDM := func() reply { return w.call("novata", http.MethodGet, "/conversations/with/"+other, nil) }

	w.must("novata", http.MethodPost, "/friends/request", map[string]any{"username": profile("novata", other).field("username")}, http.StatusCreated)
	if r := openDM(); r.status != http.StatusForbidden {
		t.Errorf("mensagem direta com o pedido pendente: %d %s", r.status, r.body)
	}
	w.must("outra", http.MethodPut, "/friends/"+profile("outra", me).field("username")+"/accept", nil, http.StatusOK)
	if got := profile("novata", other).field("relationship"); got != "friend" {
		t.Errorf("vínculo depois do aceite = %q", got)
	}
	if r := openDM(); r.status >= 300 {
		t.Errorf("mensagem direta entre amigas: %d %s", r.status, r.body)
	}

	// Quem saiu do oficial volta a ser estranha.
	w.register("terceira")
	w.must("terceira", http.MethodPost, "/official-server/intro", map[string]any{"stay": false}, http.StatusOK)
	if p := profile("novata", w.ids["terceira"]); p.field("relationship") != "none" || p.field("username") != "" {
		t.Errorf("perfil de quem saiu: %s", p.body)
	}
}

func TestDBOficialForaDoRankEDosAniversarios(t *testing.T) {
	w := newOfficialApp(t)
	ctx := context.Background()
	// Maior que o de qualquer rodada anterior: o banco é compartilhado.
	top := 5_000_000_000_000 + time.Now().UnixMilli()
	for i, id := range []string{w.id, w.server} { // o oficial teria mais XP
		w.exec(`INSERT INTO server_levels (server_id, xp) VALUES ($1, $2) ON CONFLICT (server_id) DO UPDATE SET xp = EXCLUDED.xp`, id, top-int64(i))
	}
	repo := serverranking.NewRepository(w.db)
	entries, err := repo.TopServers(ctx, 5)
	if err != nil || len(entries) == 0 || entries[0].ServerID != w.server {
		t.Fatalf("topo do rank: %+v, %v", entries, err)
	}
	mine, err := repo.MineOf(ctx, w.ids["dono"])
	if err != nil || len(mine) != 1 || mine[0].ServerID != w.server || mine[0].Position != 1 {
		t.Errorf("os do dono: %+v, %v", mine, err)
	}
	if v := w.view("dono").Server; v.Level <= 1 {
		t.Errorf("o oficial tem nível normalmente: %+v", v)
	}

	now := time.Now()
	w.exec(`UPDATE users SET birthday_day = $2, birthday_month = $3, birthday_year = 1990, announce_birthday = TRUE WHERE id = $1`, w.ids["dono"], now.Day(), int(now.Month()))
	targets, err := birthday.BirthdayRepository(w.db).Targets(ctx, int(now.Month()), []int{now.Day()})
	if err != nil {
		t.Fatal(err)
	}
	told := []string{}
	for _, target := range targets {
		told = append(told, target.ServerID)
	}
	if !slices.Contains(told, w.server) || slices.Contains(told, w.id) {
		t.Errorf("servidores avisados do aniversário: %v", told)
	}
}
