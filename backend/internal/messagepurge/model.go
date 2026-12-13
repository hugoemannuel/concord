// Package messagepurge: a pessoa apaga de uma vez as mensagens que enviou,
// escolhendo onde e de quando (docs/adr/0095). Aqui só se conta, lista e
// marca; quem apaga é o message.ExpirySweeper.
package messagepurge

// Where é onde a limpeza vale.
type Where string

const (
	WhereAll    Where = "all"
	WhereDMs    Where = "dms"
	WhereDM     Where = "dm"
	WhereServer Where = "server"
)

// Since é de quando a limpeza vale, contando para trás a partir de agora.
type Since string

const (
	Since1h  Since = "1h"
	Since24h Since = "24h"
	Since7d  Since = "7d"
	Since30d Since = "30d"
	SinceAll Since = "all"
)

// Scope é o alcance escolhido. TargetID é a conversa (dm) ou o servidor (server).
type Scope struct {
	Where    Where
	TargetID string
	Since    Since
}

// Target é um servidor ou uma conversa em que a pessoa tem mensagens.
type Target struct {
	ID      string  `json:"id"`
	Name    string  `json:"name"`
	IconURL *string `json:"icon_url"`
	// Left: a pessoa não é mais membro do servidor.
	Left bool `json:"left,omitempty"`
	// IsGroup: conversa em grupo.
	IsGroup bool `json:"is_group,omitempty"`
}

// Targets é a lista que a janela mostra em "Um servidor" e "Uma DM".
type Targets struct {
	Servers []Target `json:"servers"`
	DMs     []Target `json:"dms"`
}

// MarkResult é o que a marcação fez: o total e quantas por servidor.
type MarkResult struct {
	Total     int
	PerServer map[string]int
}

// Progress é quanto falta. Total some depois de um reinício (fica em memória).
type Progress struct {
	Remaining int  `json:"remaining"`
	Total     *int `json:"total,omitempty"`
}
