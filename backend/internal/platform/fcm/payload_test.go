package fcm

import (
	"encoding/json"
	"reflect"
	"testing"
)

// roundTrip passa o payload por JSON, como ele sai para o FCM.
func roundTrip(t *testing.T, m Message) map[string]any {
	t.Helper()
	raw, err := json.Marshal(buildPayload(m))
	if err != nil {
		t.Fatal(err)
	}
	var out struct {
		Message map[string]any `json:"message"`
	}
	if err := json.Unmarshal(raw, &out); err != nil {
		t.Fatal(err)
	}
	return out.Message
}

func TestBuildPayloadSemCategoriaIgualAoDeHoje(t *testing.T) {
	got := roundTrip(t, Message{Token: "t", Title: "Ana", Body: "oi", Data: map[string]string{"type": "dm"}})
	want := map[string]any{
		"token":        "t",
		"notification": map[string]any{"title": "Ana", "body": "oi"},
		"data":         map[string]any{"type": "dm"},
		"android": map[string]any{
			"priority":     "HIGH",
			"notification": map[string]any{"channel_id": "mensagens"},
		},
	}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("payload = %#v, quer %#v", got, want)
	}

	calls := roundTrip(t, Message{Token: "t", Title: "Ana", Body: "oi", Channel: "chamadas"})
	channel := calls["android"].(map[string]any)["notification"].(map[string]any)["channel_id"]
	if channel != "chamadas" {
		t.Fatalf("channel_id = %v, quer chamadas", channel)
	}
}

func TestBuildPayloadComCategoriaSoDados(t *testing.T) {
	data := map[string]string{"type": "dm", "conversation_id": "c1", "message_id": "m1"}
	got := roundTrip(t, Message{Token: "t", Title: "Ana", Body: "oi", Category: "message_reply", Data: data})

	if _, ok := got["notification"]; ok {
		t.Fatal("push só de dados não pode ter o bloco notification")
	}
	if android := got["android"]; !reflect.DeepEqual(android, map[string]any{"priority": "HIGH"}) {
		t.Fatalf("android = %#v, quer só a prioridade", android)
	}
	d := got["data"].(map[string]any)
	wantFields := map[string]string{
		"title": "Ana", "message": "oi", "categoryId": "message_reply", "channelId": "mensagens",
		"tag": "m1", "type": "dm", "conversation_id": "c1", "message_id": "m1",
	}
	for k, v := range wantFields {
		if d[k] != v {
			t.Errorf("data[%q] = %v, quer %q", k, d[k], v)
		}
	}
	var body map[string]string
	if err := json.Unmarshal([]byte(d["body"].(string)), &body); err != nil {
		t.Fatalf("body não é JSON: %v", err)
	}
	if !reflect.DeepEqual(body, data) {
		t.Fatalf("body = %#v, quer %#v (o app lê a rota daqui)", body, data)
	}
	if len(data) != 3 {
		t.Fatal("buildPayload não pode mexer no Data de quem chamou")
	}
}

func TestBuildPayloadComCategoriaSemMessageID(t *testing.T) {
	got := roundTrip(t, Message{Token: "t", Title: "Ana", Body: "oi", Category: "message_reply", Data: map[string]string{"type": "dm"}})
	if _, ok := got["data"].(map[string]any)["tag"]; ok {
		t.Fatal("sem message_id não há tag")
	}
}
