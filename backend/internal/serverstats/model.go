package serverstats

// MinPeople: com menos gente que isto num recorte (canal, horário, quem
// entrou), o número não sai do servidor: daria para deduzir de quem é.
const MinPeople = 5

const (
	maxDays = 90
	// maxChannels: quantos canais a tela mostra.
	maxChannels = 10
	// Volta: participou entre o 7º e o 13º dia depois de entrar.
	returnFrom = 7
	returnTo   = 13
)

// Periods: os períodos que a tela oferece, em dias.
var Periods = []int{7, 30, maxDays}

// Total é um número do período. Previous é o do período anterior; nil quando
// ele não foi contado inteiro e a comparação enganaria.
type Total struct {
	Value    float64  `json:"value"`
	Previous *float64 `json:"previous"`
}

// DayPoint é um dia dos gráficos. Leaves e VoiceSeconds são nil antes de
// Report.Since.
type DayPoint struct {
	Day          string `json:"day"`
	Messages     int    `json:"messages"`
	Active       int    `json:"active"`
	Joins        int    `json:"joins"`
	Leaves       *int   `json:"leaves"`
	VoiceSeconds *int64 `json:"voice_seconds"`
}

// ChannelUse é o uso de um canal no período (MinPeople pessoas ou mais).
type ChannelUse struct {
	ID           string `json:"id"`
	Name         string `json:"name"`
	Type         string `json:"type"`
	People       int    `json:"people"`
	Messages     int    `json:"messages"`
	VoiceSeconds int64  `json:"voice_seconds"`
}

// Newcomers: das entradas entre From e To, que parte participou entre o 7º e o
// 13º dia. ReturnedPct vai de 10 em 10: com o número exato, comparar a tela de
// um dia com a do seguinte diria se uma pessoa voltou.
type Newcomers struct {
	From        string `json:"from"`
	To          string `json:"to"`
	Joined      int    `json:"joined"`
	ReturnedPct int    `json:"returned_pct"`
}

// Report é o que a tela mostra: só totais do servidor.
type Report struct {
	Days int    `json:"days"`
	From string `json:"from"`
	To   string `json:"to"`
	// Since: desde quando voz e saídas contam neste servidor.
	Since     string `json:"since"`
	MinPeople int    `json:"min_people"`

	Members  Total `json:"members"`
	Joins    Total `json:"joins"`
	Leaves   Total `json:"leaves"`
	Messages Total `json:"messages"`
	// Active: pessoas ativas por dia, em média.
	Active       Total `json:"active"`
	VoiceSeconds Total `json:"voice_seconds"`

	Series   []DayPoint   `json:"series"`
	Channels []ChannelUse `json:"channels"`
	// Hours: pessoas ativas em cada hora do dia (0 a 23), em média por dia; nil
	// na hora com menos de MinPeople pessoas no período.
	Hours []*float64 `json:"hours"`
	// Newcomers é nil com menos de MinPeople pessoas já avaliadas.
	Newcomers *Newcomers `json:"newcomers"`
}
