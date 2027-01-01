package websocket

import (
	"context"
	"encoding/json"
	"log"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"

	"gin-quickstart/backend/internal/platform/wsevent"
	"gin-quickstart/backend/internal/user"
)

// Atividade ("rich presence"): o que a pessoa está jogando (e ouvindo, em
// listening.go) agora. Fica só na memória do hub, como a presença: some
// quando a última conexão cai.

const (
	ActivityKindGame = "game"
	ActivityKindApp  = "app"

	maxActivityNameRunes = 64
	// Limite do appid da Steam (inteiro de 32 bits); acima disso é lixo.
	maxSteamAppID = 1<<31 - 1
	// Um jogo novo a cada tantos segundos, no máximo, por usuário.
	activityMinInterval = time.Second
)

// steamIconHashRE: sha1 em hexadecimal do ícone do jogo no CDN da Steam.
var steamIconHashRE = regexp.MustCompile(`^[0-9a-f]{40}$`)

type Activity struct {
	Name string `json:"name"`
	Kind string `json:"kind"`
	// Unix em milissegundos de quando começou.
	StartedAt int64 `json:"started_at"`
	// AppID do jogo na Steam (ícone no cliente); 0 = jogo fora da Steam.
	AppID int64 `json:"app_id,omitempty"`
	// IconHash é o sha1 do ícone na Steam; só vale junto com AppID.
	IconHash string `json:"icon_hash,omitempty"`
	// HideTime: a pessoa escolheu não mostrar há quanto tempo joga.
	HideTime bool `json:"hide_time,omitempty"`
}

// ActivityEntry é o que alguém está fazendo agora. O jogo vai nos campos de
// cima (o formato de antes, que apps antigos leem) e a música em "listening".
type ActivityEntry struct {
	*Activity
	Listening *Listening `json:"listening,omitempty"`
}

func (e ActivityEntry) empty() bool {
	return e.Activity == nil && e.Listening == nil
}

// sameGame: o mesmo jogo de novo (o início não conta) não avisa ninguém.
func sameGame(prev, next Activity) bool {
	prev.StartedAt, next.StartedAt = 0, 0
	return prev == next
}

// HandleActivity trata "activity:set" e "activity:clear" vindos do aparelho from.
// O "kind" diz o tipo; sem ele (apps antigos), é o jogo.
func (h *Hub) HandleActivity(from activityDevice, userID, evType string, payload json.RawMessage) {
	listening := activityKind(payload) == ActivityKindListening
	if evType == "activity:clear" {
		h.clearActivity(from, userID, listening)
		return
	}
	if listening {
		if l, ok := parseListening(payload, time.Now()); ok {
			h.setListening(from, userID, l)
		}
		return
	}
	if a, ok := parseGameActivity(payload, time.Now()); ok {
		h.setActivity(from, userID, a)
	}
}

func activityKind(payload json.RawMessage) string {
	var p struct {
		Kind string `json:"kind"`
	}
	_ = json.Unmarshal(payload, &p)
	return p.Kind
}

func (h *Hub) clearActivity(from activityDevice, userID string, listening bool) {
	if listening {
		h.setListening(from, userID, nil)
		return
	}
	h.setActivity(from, userID, nil)
}

// parseGameActivity valida o jogo que o app mandou; ok = false descarta.
func parseGameActivity(payload json.RawMessage, now time.Time) (*Activity, bool) {
	var p struct {
		Name      string `json:"name"`
		Kind      string `json:"kind"`
		StartedAt int64  `json:"started_at"`
		AppID     int64  `json:"app_id"`
		IconHash  string `json:"icon_hash"`
		HideTime  bool   `json:"hide_time"`
	}
	if err := json.Unmarshal(payload, &p); err != nil {
		return nil, false
	}
	name := strings.TrimSpace(p.Name)
	if !validPrimaryKind(p.Kind) || !runesWithin(name, 1, maxActivityNameRunes) {
		return nil, false
	}
	var appID int64
	var iconHash string
	if p.Kind == ActivityKindGame {
		appID, iconHash = steamIcon(p.AppID, p.IconHash)
	}
	return &Activity{Name: name, Kind: p.Kind, StartedAt: clampStart(p.StartedAt, now), AppID: appID, IconHash: iconHash, HideTime: p.HideTime}, true
}

func validPrimaryKind(kind string) bool {
	return kind == ActivityKindGame || kind == ActivityKindApp
}

// runesWithin: o texto tem entre min e max caracteres.
func runesWithin(s string, min, max int) bool {
	n := utf8.RuneCountInString(s)
	return n >= min && n <= max
}

// clampStart: relógio do cliente não manda; início no futuro ou ausente vira agora.
func clampStart(started int64, now time.Time) int64 {
	ms := now.UnixMilli()
	if started <= 0 || started > ms {
		return ms
	}
	return started
}

// steamIcon: o ícone só vale com appid e hash válidos; senão o cliente usa o genérico.
func steamIcon(appID int64, hash string) (int64, string) {
	if appID <= 0 || appID > maxSteamAppID || !steamIconHashRE.MatchString(hash) {
		return 0, ""
	}
	return appID, hash
}

// setActivity guarda (ou limpa, com nil) o jogo do aparelho from e avisa o
// público. Sem conexão aberta, não guarda nada.
func (h *Hub) setActivity(from activityDevice, userID string, a *Activity) {
	h.changeActivity(userID, func(r *richPresence, now time.Time) {
		if a == nil {
			r[from].games.clear(userID)
			return
		}
		r[from].games.set(userID, *a, now)
	})
}

// republishOnVisibility: invisível esconde a atividade; ao voltar, ela reaparece.
func (h *Hub) republishOnVisibility(userID string, wasInvisible, nowInvisible bool) {
	if wasInvisible == nowInvisible || !h.IsOnline(userID) {
		return
	}
	h.mu.RLock()
	entry := h.rich.of(userID)
	h.mu.RUnlock()
	if entry.empty() {
		return
	}
	if nowInvisible {
		entry = ActivityEntry{}
	}
	h.publishActivity(userID, entry)
}

// publishActivity manda presence:activity (jogo e música, null = nada) para o
// público e para as conexões do próprio usuário. A consulta do público roda
// fora do lock.
func (h *Hub) publishActivity(userID string, entry ActivityEntry) {
	h.mu.RLock()
	provider := h.audience
	h.mu.RUnlock()

	event := wsevent.Marshal("presence:activity", map[string]interface{}{
		"user_id":   userID,
		"activity":  entry.Activity,
		"listening": entry.Listening,
	})
	h.SendToUser(userID, event)
	if provider == nil {
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	ids, err := provider.Audience(ctx, userID)
	if err != nil {
		log.Printf("[ws] activity audience of %s: %v", userID, err)
		return
	}
	// Uma passada só sob o RLock (cada conexão recebe uma vez), não um lock por destinatário.
	h.BroadcastToRoomsExcept(userRooms(ids), "", event)
}

// ActivitiesFor devolve a atividade de cada id que viewerID pode ver (ele
// mesmo, amigos e quem divide servidor), sem quem está offline ou invisível.
func (h *Hub) ActivitiesFor(ctx context.Context, viewerID string, ids []string) map[string]ActivityEntry {
	h.mu.RLock()
	provider := h.audience
	h.mu.RUnlock()

	result := make(map[string]ActivityEntry)
	if provider == nil {
		return result
	}
	audience, err := provider.Audience(ctx, viewerID)
	if err != nil {
		log.Printf("[ws] activities audience of %s: %v", viewerID, err)
		return result
	}
	allowed := make(map[string]struct{}, len(audience)+1)
	allowed[viewerID] = struct{}{}
	for _, id := range audience {
		allowed[id] = struct{}{}
	}

	h.mu.RLock()
	defer h.mu.RUnlock()
	for _, id := range ids {
		if _, ok := allowed[id]; !ok {
			continue
		}
		entry := h.rich.of(id)
		if entry.empty() || h.effectiveStatusLocked(id) == user.StatusOffline {
			continue
		}
		result[id] = entry
	}
	return result
}
