package richmessage

import "encoding/json"

// Node abre o leitor deste pacote para quem valida outro formato que um bot manda
// (comandos, modais, regras): os mesmos erros, com o caminho do campo e todos de
// uma vez.
type Node struct{ n node }

// Read lê um JSON; path é como os erros o chamam. problems devolve o que os
// leitores anotaram (*Error, ou nil).
func Read(raw json.RawMessage, path string) (n Node, problems func() error) {
	inner, report := root(raw, path)
	return Node{inner}, report.err
}

// Get é o campo de um objeto; ausente, é um Node vazio.
func (n Node) Get(key string) Node { return Node{n.n.get(key)} }

// Items são os itens da lista, no máximo max.
func (n Node) Items(max int) []Node {
	items := n.n.list(max)
	out := make([]Node, len(items))
	for i, item := range items {
		out[i] = Node{item}
	}
	return out
}

// Object: é um objeto? Ausente também é erro.
func (n Node) Object() bool {
	if n.n.missing() {
		n.n.fail("precisa ser um objeto, veio null")
	}
	return n.n.object()
}

func (n Node) Missing() bool                   { return n.n.missing() }
func (n Node) Fail(format string, args ...any) { n.n.fail(format, args...) }

// Text: texto aparado de até max letras ("" se ausente); Required, obrigatório.
func (n Node) Text(max int) string     { return n.n.text(max) }
func (n Node) Required(max int) string { return n.n.required(max) }

func (n Node) Integer(min, max int) *int { return n.n.integer(min, max) }
func (n Node) Boolean() bool             { return n.n.boolean() }

// Number: número entre min e max (nil se ausente ou inválido).
func (n Node) Number(min, max float64) *float64 {
	if n.Missing() {
		return nil
	}
	number, ok := n.n.value.(json.Number)
	if !ok {
		n.Fail("precisa ser um número, veio %s", kindOf(n.n.value))
		return nil
	}
	f, err := number.Float64()
	if err != nil || f < min || f > max {
		n.Fail("precisa ser um número de %v a %v", min, max)
		return nil
	}
	return &f
}

// Embeds e Components leem estes campos dentro de outro formato (as regras do bot
// sem código), com o caminho certo nos erros.
func (n Node) Embeds() []Embed   { return readEmbeds(n.n) }
func (n Node) Components() []Row { return readComponents(n.n, false) }

// Value é o valor como veio: nil, string, json.Number, bool, []any ou map[string]any.
func (n Node) Value() any { return n.n.value }
