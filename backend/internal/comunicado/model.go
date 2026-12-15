// Package comunicado manda uma DM do Salinha Bot a todas as contas, ou a
// algumas, a pedido de quem está na própria máquina (ADR 0096). É o canal
// para o recado que precisa de notificação e que a pessoa vai querer achar
// depois; o cartão em destaque dentro do app é o internal/aviso.
package comunicado

import (
	"errors"
	"strings"
	"time"
)

var (
	ErrEmptyText        = errors.New("texto vazio")
	ErrTextTooLong      = errors.New("texto maior que uma mensagem")
	ErrInvalidText      = errors.New("texto com caractere inválido")
	ErrAudience         = errors.New("informe all ou to (um dos dois)")
	ErrInvalidRecipient = errors.New("destinatário inválido")
	ErrBusy             = errors.New("já existe um envio em andamento")
	ErrWeakToken        = errors.New("COMUNICADO_TOKEN curto demais")
	// ErrNotTested: pelo painel, o envio de verdade pede antes o "mandar só
	// para mim" do mesmo texto (ADR 0098).
	ErrNotTested = errors.New("mande antes só para você")
	// ErrRepeated: o mesmo texto já foi para todas as contas há pouco.
	ErrRepeated = errors.New("esse texto já foi para todas as contas há pouco")
	// ErrCountChanged: o número de contas confirmado na tela não é mais o de agora.
	ErrCountChanged = errors.New("o número de contas mudou")
)

const (
	// TestValidFor: por quanto tempo o teste para si libera o envio do mesmo texto.
	TestValidFor = 24 * time.Hour
	// RepeatWindow: o mesmo texto para todas as contas dentro desta janela
	// pede confirmação a mais (confirm_repeat).
	RepeatWindow = 10 * time.Minute
	// HistoryLimit: quantos envios a aba do painel lista.
	HistoryLimit = 30
	// SearchLimit: quantas contas a busca do painel devolve.
	SearchLimit = 20
)

// MinTokenLength: o COMUNICADO_TOKEN é um segredo gerado (openssl rand -hex 32), não uma senha.
const MinTokenLength = 32

// Input: o texto e para quem vai. All manda a toda conta ativa; To, só aos ids
// listados (que também precisam ser de contas ativas). Os dois juntos, ou
// nenhum, é pedido inválido: nada sai por engano.
type Input struct {
	Text string   `json:"text"`
	To   []string `json:"to"`
	All  bool     `json:"all"`
	// ConfirmRepeat: no painel, manda mesmo que o mesmo texto tenha ido para
	// todas as contas há menos de RepeatWindow. A rota interna ignora.
	ConfirmRepeat bool `json:"confirm_repeat"`
	// Expected: no painel, para todas as contas, o número que a pessoa
	// confirmou na tela; diferente do de agora, nada sai. 0: não confere.
	Expected int `json:"expected"`
}

// Result: quantas contas receberam e os ids que ficaram sem receber (o envio
// falhou ou o backend desligou antes de chegar neles).
type Result struct {
	Sent   int      `json:"sent"`
	Failed []string `json:"failed"`
}

// ParseToken lê o COMUNICADO_TOKEN do ambiente. Vazio desliga a rota (sem
// erro); curto demais também desliga, com erro para o log.
func ParseToken(env string) (string, error) {
	token := strings.TrimSpace(env)
	if token == "" {
		return "", nil
	}
	if len(token) < MinTokenLength {
		return "", ErrWeakToken
	}
	return token, nil
}

// Entry: a linha que o histórico abre antes do primeiro destinatário.
// AuthorID vazio com ViaVPS: pedido pela rota interna.
type Entry struct {
	AuthorID   string
	ViaVPS     bool
	Test       bool
	Text       string
	All        bool
	Recipients int
}

// Author: quem do time mandou (nil no histórico: VPS ou conta apagada).
type Author struct {
	ID          string `json:"id"`
	Username    string `json:"username"`
	DisplayName string `json:"display_name"`
}

// Envio: uma linha do histórico, como a aba mostra. FinishedAt nil e o envio
// não está em andamento: o backend parou no meio (sem resultado).
type Envio struct {
	ID         string     `json:"id"`
	Author     *Author    `json:"author"`
	ViaVPS     bool       `json:"via_vps"`
	Text       string     `json:"text"`
	All        bool       `json:"all"`
	Recipients int        `json:"recipients"`
	Sent       int        `json:"sent"`
	Failed     []string   `json:"failed"`
	StartedAt  time.Time  `json:"started_at"`
	FinishedAt *time.Time `json:"finished_at"`
}

// Progress: o envio em andamento (um por vez).
type Progress struct {
	ID         string    `json:"id"`
	All        bool      `json:"all"`
	Test       bool      `json:"test"`
	Recipients int       `json:"recipients"`
	Sent       int       `json:"sent"`
	Failed     int       `json:"failed"`
	StartedAt  time.Time `json:"started_at"`
}

// Account: uma conta que a busca do painel acha para mandar só a ela.
type Account struct {
	ID          string `json:"id"`
	Username    string `json:"username"`
	DisplayName string `json:"display_name"`
	AvatarURL   string `json:"avatar_url"`
}

// Overview: o que a aba carrega ao abrir.
type Overview struct {
	// Accounts: quantas contas "todas as contas" alcança agora.
	Accounts int       `json:"accounts"`
	Sending  *Progress `json:"sending"`
	History  []Envio   `json:"history"`
}
