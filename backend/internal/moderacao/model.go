// Package moderacao: o que o time da Salinha faz a partir de uma denúncia
// (ADR 0132): avisar a pessoa e ouvir a explicação dela, tirar itens do
// perfil, suspender com prazo e banir decidindo o destino de cada servidor.
package moderacao

import (
	"encoding/json"
	"errors"
	"slices"
	"strings"
	"time"
	"unicode/utf8"
)

const (
	maxText   = 500
	maxReason = 200
)

var (
	ErrInvalid       = errors.New("dados inválidos")
	ErrNotFound      = errors.New("não encontrado")
	ErrClosed        = errors.New("esta denúncia já foi finalizada")
	ErrNoTarget      = errors.New("a conta denunciada não existe mais")
	ErrProtected     = errors.New("esta conta é do time ou de um bot e não pode ser punida por aqui")
	ErrAnswered      = errors.New("você já enviou sua explicação")
	ErrServerChoice  = errors.New("confira o destino dos servidores")
	ErrNotPunished   = errors.New("esta conta não está punida")
	ErrDuplicate     = errors.New("já existe outra denúncia aberta desta pessoa sobre a mesma conta")
	ErrDeleteConfirm = errors.New("confirme que quer apagar o servidor de vez")
	ErrSelf          = errors.New("você não pode fazer isso na sua própria conta")
	ErrModerator     = errors.New("só o time age sobre outro moderador")
	ErrTeamPunished  = errors.New("esta conta foi punida pelo time, só ele pode mudar")
)

// Rules: os motivos do aviso e como a pessoa os lê.
var Rules = map[string]string{
	"violencia": "Apologia à violência ou a assassinos",
	"odio":      "Discurso de ódio",
	"explicito": "Imagem explícita ou gore",
	"outro":     "Outro motivo",
}

// Itens do perfil que o aviso cita e que o time pode tirar.
const (
	ItemAvatar = "avatar"
	ItemBanner = "banner"
	ItemStatus = "nota"
	ItemTyping = "digitando"
	ItemBio    = "bio"
)

var itemOrder = []string{ItemAvatar, ItemBanner, ItemStatus, ItemTyping, ItemBio}

var itemNames = map[string]string{
	ItemAvatar: "avatar", ItemBanner: "banner", ItemStatus: "nota",
	ItemTyping: "frase do “digitando”", ItemBio: "bio",
}

// cleanItems: só itens conhecidos, sem repetir, na ordem da tela.
func cleanItems(items []string) ([]string, error) {
	for _, it := range items {
		if !slices.Contains(itemOrder, it) {
			return nil, ErrInvalid
		}
	}
	out := []string{}
	for _, it := range itemOrder {
		if slices.Contains(items, it) {
			out = append(out, it)
		}
	}
	return out, nil
}

func itemList(items []string) string {
	names := make([]string, len(items))
	for i, it := range items {
		names[i] = itemNames[it]
	}
	return strings.Join(names, ", ")
}

// cleanText: aparado e com 1 a limit letras.
func cleanText(raw string, limit int) (string, error) {
	text := strings.TrimSpace(raw)
	if text == "" || utf8.RuneCountInString(text) > limit {
		return "", ErrInvalid
	}
	return text, nil
}

// NoticeInput: o aviso que o time manda.
type NoticeInput struct {
	Rule  string   `json:"rule"`
	Items []string `json:"items"`
	Days  int      `json:"days"`
	Text  string   `json:"text"`
}

func (in NoticeInput) validated() (NoticeInput, error) {
	var err error
	if in.Items, err = cleanItems(in.Items); err != nil {
		return in, err
	}
	if in.Text, err = cleanText(in.Text, maxText); err != nil {
		return in, err
	}
	if Rules[in.Rule] == "" || !slices.Contains([]int{1, 3, 7}, in.Days) {
		return in, ErrInvalid
	}
	return in, nil
}

// Notice: um aviso guardado.
type Notice struct {
	ID          string
	ReportID    string
	UserID      string
	Rule        string
	Items       []string
	Text        string
	Deadline    time.Time
	Explanation string
	ExplainedAt *time.Time
	// Open: a denúncia ainda não foi finalizada. Latest: é o aviso mais novo dela.
	Open   bool
	Latest bool
}

// NoticeView: o aviso como a pessoa avisada o vê.
type NoticeView struct {
	ID          string    `json:"id"`
	Rule        string    `json:"rule"`
	Items       []string  `json:"items"`
	Text        string    `json:"text"`
	Deadline    time.Time `json:"deadline"`
	Explanation string    `json:"explanation"`
	CanExplain  bool      `json:"can_explain"`
	Closed      bool      `json:"closed"`
}

func (n Notice) view() NoticeView {
	return NoticeView{ID: n.ID, Rule: Rules[n.Rule], Items: n.Items, Text: n.Text, Deadline: n.Deadline,
		Explanation: n.Explanation, CanExplain: n.Open && n.Latest && n.ExplainedAt == nil, Closed: !n.Open}
}

type PunishmentKind string

const (
	Suspension PunishmentKind = "suspensao"
	Ban        PunishmentKind = "banimento"
)

// SuspendInput: Days 0 = até o time liberar.
type SuspendInput struct {
	Days   int    `json:"days"`
	Reason string `json:"reason"`
}

// O que fazer com um servidor da pessoa banida.
const (
	ServerKeep     = "manter"
	ServerTransfer = "passar"
	ServerDelete   = "apagar"
)

type ServerChoice struct {
	ServerID   string `json:"server_id"`
	Action     string `json:"action"`
	NewOwnerID string `json:"new_owner_id"`
}

type BanInput struct {
	Reason        string         `json:"reason"`
	Servers       []ServerChoice `json:"servers"`
	ConfirmDelete bool           `json:"confirm_delete"`
}

// ServerOutcome: o que aconteceu com cada servidor (Failed: a ação não deu
// certo e o servidor ficou como estava).
type ServerOutcome struct {
	ServerID string `json:"server_id"`
	Name     string `json:"name"`
	Action   string `json:"action"`
	NewOwner string `json:"new_owner,omitempty"`
	Failed   bool   `json:"failed,omitempty"`
}

// Punishment: a punição valendo, como o login e a denúncia a mostram.
type Punishment struct {
	ID        string          `json:"-"`
	UserID    string          `json:"-"`
	ReportID  *string         `json:"-"`
	Kind      PunishmentKind  `json:"kind"`
	Reason    string          `json:"reason"`
	EndsAt    *time.Time      `json:"ends_at"`
	Servers   []ServerOutcome `json:"servers"`
	CreatedAt time.Time       `json:"created_at"`
	// ByModerator: aplicada por um moderador global (ADR 0160), não pelo time.
	ByModerator bool `json:"-"`
}

// Eventos do histórico da denúncia.
const (
	EventNotice     = "aviso"
	EventExplained  = "explicacao"
	EventCleaned    = "limpeza"
	EventSuspended  = "suspensao"
	EventBanned     = "banimento"
	EventReactivate = "reativacao"
	EventReopened   = "reabertura"
)

type Event struct {
	ID        int64           `json:"id"`
	Kind      string          `json:"kind"`
	ActorName *string         `json:"actor_name"`
	Detail    json.RawMessage `json:"detail"`
	CreatedAt time.Time       `json:"created_at"`
	// Seen: a pessoa já viu o aviso (nulo: o evento não é um aviso). SeenAt: a
	// primeira vez que o cartão abriu; nulo se só se sabe que ela leu a DM.
	Seen   *bool      `json:"seen"`
	SeenAt *time.Time `json:"seen_at"`
}

type Candidate struct {
	ID    string `json:"id"`
	Name  string `json:"name"`
	Admin bool   `json:"admin"`
}

type OwnedServer struct {
	ID         string      `json:"id"`
	Name       string      `json:"name"`
	Members    int         `json:"members"`
	Candidates []Candidate `json:"candidates"`
}

// Case: tudo o que a denúncia mostra além da evidência.
type Case struct {
	Events     []Event       `json:"events"`
	Punishment *Punishment   `json:"punishment"`
	Servers    []OwnedServer `json:"servers"`
	// Protected: conta do time ou de bot; dá para avisar, não para punir.
	Protected bool `json:"protected"`
}
