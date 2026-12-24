package message

import (
	"strconv"
	"strings"
)

// O SQL da busca: condições, argumentos e ordem.

// escapeLike escapa os curingas do LIKE (o termo é texto, não padrão).
func escapeLike(s string) string {
	return strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`).Replace(s)
}

// mentionPattern: regex (Postgres, sem diferenciar maiúsculas) de @username
// como palavra inteira, com a mesma regra de token do @nick do app: o "@"
// abre o token (começo, espaço ou pontuação de abertura) e o nick acaba em
// fim, espaço, pontuação ou ponto final. username já validado.
func mentionPattern(username string) string {
	return `(^|[[:space:]([{"'<*~“‘«])@` + username + `($|[^A-Za-z0-9_.@/'’-]|\.+($|[^A-Za-z0-9_])|['’]($|[^[:alpha:]]))`
}

// sqlArgs monta os placeholders $n na ordem.
type sqlArgs struct{ values []any }

func (a *sqlArgs) add(v any) string {
	a.values = append(a.values, v)
	return "$" + strconv.Itoa(len(a.values))
}

// buildSearchWhere monta o WHERE da busca (sobre messages m, users u e
// channels c) e os argumentos. O texto e o LIKE usam search_normalize, a
// mesma função do índice de trigramas (migration 000055).
func buildSearchWhere(scope SearchScope, f SearchFilter, args *sqlArgs) string {
	conds := []string{notExpired, scope.cond(args)}
	for _, t := range f.Terms {
		conds = append(conds, "search_normalize(m.content) LIKE '%' || search_normalize("+args.add(escapeLike(t))+"::text) || '%'")
	}
	if len(f.From) > 0 {
		p := args.add(f.From)
		conds = append(conds, "(u.id::text = ANY("+p+"::text[]) OR lower(u.username) = ANY("+p+"::text[]))")
	}
	if len(f.In) > 0 {
		p := args.add(f.In)
		conds = append(conds, "(m.channel_id::text = ANY("+p+"::text[]) OR lower(c.name) = ANY("+p+"::text[]) OR c.parent_id::text = ANY("+p+"::text[]))")
	}
	conds = append(conds, hasConds(f.Has, args)...)
	for _, name := range f.Mentions {
		conds = append(conds, "m.content ~* "+args.add(mentionPattern(name)))
	}
	if f.Since != nil {
		conds = append(conds, "m.created_at >= "+args.add(*f.Since))
	}
	if f.Until != nil {
		conds = append(conds, "m.created_at < "+args.add(*f.Until))
	}
	switch f.AuthorType {
	case AuthorBot:
		conds = append(conds, "u.is_bot")
	case AuthorUser:
		conds = append(conds, "NOT u.is_bot")
	}
	conds = append(conds, pinnedCond(f.Pinned)...)
	conds = append(conds, lastingCond(f.Lasting)...)
	return strings.Join(conds, "\n\t\tAND ")
}

// lastingCond: sem as passageiras (temporária de canal e visualização única).
func lastingCond(lasting bool) []string {
	if !lasting {
		return nil
	}
	return []string{
		"(m.channel_id IS NULL OR m.expires_at IS NULL)",
		"NOT EXISTS (SELECT 1 FROM message_attachments va WHERE va.message_id = m.id AND va.view_once)",
	}
}

// pinnedCond: só as fixadas, só as não fixadas, ou nenhuma condição (nil).
func pinnedCond(pinned *bool) []string {
	const isPinned = "EXISTS (SELECT 1 FROM channel_pinned_messages pm WHERE pm.message_id = m.id)"
	switch {
	case pinned == nil:
		return nil
	case *pinned:
		return []string{isPinned}
	}
	return []string{"NOT " + isPinned}
}

// hasConds: uma condição por tipo do has:. Imagem e vídeo ignoram anexo de
// visualização única, que a busca não pode revelar (D11).
func hasConds(kinds []string, args *sqlArgs) []string {
	var conds []string
	for _, kind := range kinds {
		switch kind {
		case HasLink:
			conds = append(conds, `m.content ~* 'https?://'`)
		case HasFile:
			conds = append(conds, "EXISTS (SELECT 1 FROM message_attachments a WHERE a.message_id = m.id)")
		case HasImage, HasVideo, HasAudio:
			conds = append(conds, "EXISTS (SELECT 1 FROM message_attachments a WHERE a.message_id = m.id AND a.kind = "+args.add(kind)+" AND NOT a.view_once)")
		case HasPoll:
			conds = append(conds, "EXISTS (SELECT 1 FROM polls p WHERE p.message_id = m.id)")
		}
	}
	return conds
}

// buildSearchOrder: newest/oldest por (created_at, id); relevance pelo
// quanto o texto se parece com os termos (word_similarity do pg_trgm), com a
// mais nova desempatando. Sem texto, relevance é newest.
func buildSearchOrder(f SearchFilter, args *sqlArgs) string {
	switch {
	case f.Sort == SortOldest:
		return "m.created_at ASC, m.id ASC"
	case f.Sort == SortRelevance && len(f.Terms) > 0:
		p := args.add(strings.Join(f.Terms, " "))
		return "word_similarity(search_normalize(" + p + "::text), search_normalize(m.content)) DESC, m.created_at DESC, m.id DESC"
	}
	return "m.created_at DESC, m.id DESC"
}
