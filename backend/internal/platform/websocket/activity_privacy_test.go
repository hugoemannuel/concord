package websocket

import (
	"encoding/json"
	"testing"
	"time"
)

// Escolher o que mostrar: jogo sem o tempo e música em modo discreto.

func TestGameHideTimeGoesToAudience(t *testing.T) {
	h, _, friend, _ := activityHub()
	h.HandleActivity(onComputer, "a", "activity:set", json.RawMessage(`{"name":"VALORANT","kind":"game","hide_time":true}`))

	evs := drainActivity(t, friend)
	if len(evs) != 1 || evs[0].Payload.Activity == nil || !evs[0].Payload.Activity.HideTime {
		t.Fatalf("amigo devia receber o jogo com hide_time: %+v", evs)
	}
}

func TestGameHideTimeChangeIsNotTheSameGame(t *testing.T) {
	prev := Activity{Name: "VALORANT", Kind: ActivityKindGame}
	next := prev
	next.HideTime = true
	if sameGame(prev, next) {
		t.Fatal("trocar hide_time precisa avisar quem vê")
	}
}

func TestListeningDetailsHiddenDropsTrack(t *testing.T) {
	h, _, friend, _ := activityHub()
	setListening(h, "a", `"app":"Spotify","details_hidden":true,"title":"Águas de Março","artist":"Elis Regina","album":"Elis & Tom","duration_ms":225000`)

	evs := drainActivity(t, friend)
	if len(evs) != 1 || evs[0].Payload.Listening == nil {
		t.Fatalf("amigo devia receber a música discreta: %+v", evs)
	}
	l := evs[0].Payload.Listening
	if l.App != "Spotify" || !l.DetailsHidden || l.Title != "" || l.Artist != "" || l.Album != "" {
		t.Fatalf("modo discreto não pode levar a faixa: %+v", l)
	}
}

func TestListeningDetailsHiddenWithoutTitleIsAccepted(t *testing.T) {
	if _, ok := parseListening(json.RawMessage(`{"kind":"listening","app":"Spotify","details_hidden":true}`), time.Now()); !ok {
		t.Fatal("modo discreto sem título devia valer")
	}
}

func TestListeningWithoutTitleNeedsDetailsHidden(t *testing.T) {
	if _, ok := parseListening(json.RawMessage(`{"kind":"listening","app":"Spotify","title":""}`), time.Now()); ok {
		t.Fatal("música sem título e sem modo discreto devia ser recusada")
	}
}

func TestListeningHideTimeGoesToAudience(t *testing.T) {
	l, ok := parseListening(json.RawMessage(`{"kind":"listening","app":"Spotify","title":"X","hide_time":true}`), time.Now())
	if !ok || !l.HideTime {
		t.Fatalf("hide_time da música devia passar: %+v %v", l, ok)
	}
}
