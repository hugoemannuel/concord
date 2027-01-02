package message

import (
	"context"
	"errors"
	"strconv"

	"github.com/jackc/pgx/v5"
)

// SearchResult é uma mensagem achada, com o nome do canal (servidor) para o
// painel mostrar de onde ela é.
type SearchResult struct {
	Message
	ChannelName *string `json:"channel_name,omitempty"`
	// TopicParentID: a mensagem é de um tópico deste canal (ChannelName é o nome dele).
	TopicParentID *string `json:"topic_parent_id,omitempty"`
}

// SearchPage: uma página de resultados. Total para em SearchMaxResults
// (TotalCapped = "1000+").
type SearchPage struct {
	Results     []SearchResult `json:"results"`
	Total       int            `json:"total"`
	TotalCapped bool           `json:"total_capped"`
	Offset      int            `json:"offset"`
	Limit       int            `json:"limit"`
}

const searchFrom = messageFrom + `
	LEFT JOIN channels c ON c.id = m.channel_id
`

// searchFilterFrom: só as tabelas que o filtro usa (buildSearchWhere).
const searchFilterFrom = `
			FROM messages m
			JOIN users u ON u.id = m.author_id
			LEFT JOIN channels c ON c.id = m.channel_id`

// Search acha as mensagens do escopo que batem com o filtro. Mensagem apagada
// some da tabela (DELETE), então nunca aparece.
func (r *Repository) Search(ctx context.Context, scope SearchScope, f SearchFilter, viewerID string) (*SearchPage, error) {
	page := &SearchPage{Results: []SearchResult{}, Offset: f.Offset, Limit: f.Limit}
	if scope.empty() {
		return page, nil
	}
	if err := r.countSearch(ctx, scope, f, page); err != nil {
		return nil, err
	}
	if f.Limit <= 0 || f.Offset >= page.Total {
		return page, nil
	}
	found, err := r.searchRows(ctx, scope, f)
	if err != nil {
		return nil, err
	}
	page.Results, err = r.completeResults(ctx, found, viewerID)
	return page, err
}

// countSearch conta até o teto: COUNT(*) de tudo numa busca vaga custaria caro.
func (r *Repository) countSearch(ctx context.Context, scope SearchScope, f SearchFilter, page *SearchPage) error {
	args := &sqlArgs{}
	where := buildSearchWhere(scope, f, args)
	if err := r.db.QueryRow(ctx, `
		SELECT COUNT(*) FROM (
			SELECT 1`+searchFilterFrom+`
			WHERE `+where+`
			LIMIT `+strconv.Itoa(SearchMaxResults+1)+`
		) t`, args.values...).Scan(&page.Total); err != nil {
		return err
	}
	if page.Total > SearchMaxResults {
		page.Total = SearchMaxResults
		page.TotalCapped = true
	}
	return nil
}

// searchRows lê a página, ainda sem reações, enquetes e anexos.
func (r *Repository) searchRows(ctx context.Context, scope SearchScope, f SearchFilter) ([]SearchResult, error) {
	args := &sqlArgs{}
	sql := searchRowsSQL(scope, f, args)
	rows, err := r.db.Query(ctx, sql, args.values...)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (SearchResult, error) {
		var found SearchResult
		var err error
		found.Message, err = scanMessageRow(row, &found.ChannelName, &found.TopicParentID)
		return found, err
	})
}

// searchRowsSQL escolhe a página só com o que o filtro usa e depois monta as
// colunas largas (autor, resposta, figurinha, perfil) dessas mensagens. Numa
// consulta só, o banco montava tudo o que bateu no filtro antes de ordenar.
// É um array, e não um IN: com ele o banco vai direto à chave das mensagens.
func searchRowsSQL(scope SearchScope, f SearchFilter, args *sqlArgs) string {
	where := buildSearchWhere(scope, f, args)
	order := buildSearchOrder(f, args)
	limit, offset := args.add(f.Limit), args.add(f.Offset)
	return `
		SELECT ` + messageColumns + `, c.name, c.parent_id::text
		` + searchFrom + `
		WHERE m.id = ANY(ARRAY(
			SELECT m.id` + searchFilterFrom + `
			WHERE ` + where + `
			ORDER BY ` + order + `
			LIMIT ` + limit + ` OFFSET ` + offset + `
		))
		ORDER BY ` + order
}

// completeResults põe reações, enquetes e anexos nos resultados.
func (r *Repository) completeResults(ctx context.Context, results []SearchResult, viewerID string) ([]SearchResult, error) {
	messages := make([]Message, len(results))
	for i := range results {
		messages[i] = results[i].Message
	}
	err := errors.Join(
		r.attachReactions(ctx, messages),
		r.AttachPolls(ctx, messages, viewerID),
		r.AttachAttachments(ctx, messages),
	)
	for i := range results {
		results[i].Message = messages[i]
	}
	return results, err
}
