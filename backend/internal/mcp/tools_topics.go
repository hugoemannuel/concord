package mcp

import (
	"context"
	"errors"
	"maps"
)

const (
	aTopic = "/api/topics/{topic_id}"
	aForum = "/api/forums/{channel_id}"
)

var topicID = id("topic_id", "").must()

var topicTools = []tool{
	{name: "listar_topicos", title: "Listar tópicos", desc: "Lista os tópicos de um canal, ou os ativos do servidor inteiro.",
		params: []param{inChannel, id("server_id", ""), oneOf("status", "Só com channel_id.", "active", "archived"), text("cursor", "O next_cursor da resposta anterior."), integer("limit", "Padrão 25.").min(1).max(50)},
		routes: []string{"GET " + roomChannel + "/topics", "GET " + aServer + "/topics"}, shape: under(shapeTopic, "topics")},
	{name: "ver_topico", title: "Ver tópico", desc: "Mostra um tópico ou post e os ids de quem participa.", params: []param{topicID}, routes: []string{"GET " + aTopic, "GET " + aTopic + "/members"}, run: viewTopic},
	{name: "criar_topico", title: "Criar tópico", desc: "Abre um tópico num canal de texto, já com a primeira mensagem se mandar content.", effect: writes,
		params: []param{inChannel.must(), text("name", "").max(100).must(), text("content", "").max(4000), id("source_message_id", "Abre a partir desta mensagem."), oneOf("auto_archive_minutes", "Padrão 1440.", 60, 1440, 4320, 10080)},
		routes: []string{"POST " + roomChannel + "/topics", "POST " + roomChannel + "/messages"}, run: createTopic},
	{name: "editar_topico", title: "Editar tópico", desc: "Muda o nome, fecha ou reabre um tópico; em post de fórum, também fixa e troca as etiquetas. Quem modera e fecha também tranca.", effect: writes,
		params: []param{topicID, text("name", "").max(100), flag("closed", ""), flag("pinned", ""), ids("tag_ids", "Troca todas.").max(5), oneOf("auto_archive_minutes", "", 60, 1440, 4320, 10080)},
		routes: []string{"PATCH " + aTopic}, shape: one(shapeTopic)},
	{name: "apagar_topico", title: "Apagar tópico", desc: "Apaga um tópico ou post com todas as mensagens. Pede Gerenciar mensagens.", effect: destroys, params: []param{topicID}, routes: []string{"DELETE " + aTopic}, shape: done},
	{name: "seguir_topico", title: "Seguir tópico", desc: "Segue ou deixa de seguir um tópico.", effect: writes, params: []param{topicID, flag("unfollow", "")},
		routes: []string{"PUT " + aTopic + "/members/me", "DELETE " + aTopic + "/members/me"}, run: toggle("unfollow"), shape: done},
	{name: "ver_forum", title: "Ver fórum", desc: "Mostra as orientações, as etiquetas e os posts de um fórum.", params: []param{inChannel.must(), id("tag", "Só posts com esta etiqueta."), text("q", "Parte do título.").max(100), oneOf("sort", "", "activity", "created"), text("cursor", "O next_cursor da resposta anterior."), integer("limit", "Padrão 25.").min(1).max(50)},
		routes: []string{"GET " + aForum, "GET " + aForum + "/posts"}, run: viewForum},
	{name: "criar_post", title: "Criar post no fórum", desc: "Publica um post num fórum. O id que volta é o channel_id das respostas.", effect: writes,
		params: []param{inChannel.must(), text("title", "").max(100).must(), text("content", "").max(4000), ids("tag_ids", "").max(5), messageParams[2], text("gif_url", "https."), ids("mention_role_ids", "")},
		routes: []string{"POST " + aForum + "/posts", "POST " + aForum + "/attachments"}, run: createPost, shape: one(shapeTopic)},
	{name: "configurar_forum", title: "Configurar fórum", desc: "Muda as orientações, a ordem e as etiquetas de um fórum. Só mexe no que você mandar; tags troca a lista (repita os id das que ficam). Pede Gerenciar canais.", effect: destroys,
		params: []param{inChannel.must(), text("guidelines", "").max(1000), oneOf("default_sort", "", "activity", "created"), flag("require_tag", ""), list("tags", "", objectSchema(id("id", ""), text("name", "").max(20).must(), text("emoji", ""))).max(20)},
		routes: []string{"GET " + aForum, "PUT " + aForum}, run: editForum},
}

func shapeTopic(m map[string]any) any {
	out := args(m).only("id", "parent_id", "name", "owner_id", "archived", "locked", "pinned", "message_count", "member_count", "tag_ids", "last_activity_at", "joined", "preview")
	out["author"] = person(m["author"])
	return out
}

func viewTopic(ctx context.Context, c *caller, a args) (any, error) {
	topic, err := c.get(ctx, aTopic, a, nil)
	if err != nil {
		return nil, err
	}
	members, err := c.get(ctx, aTopic+"/members", a, nil)
	out := obj(shapeTopic(topic))
	out["member_ids"] = members["user_ids"]
	return out, err
}

func createTopic(ctx context.Context, c *caller, a args) (any, error) {
	created, err := c.api(ctx, "POST "+roomChannel+"/topics", a, nil, a.only("name", "source_message_id", "auto_archive_minutes"))
	if err != nil {
		return nil, err
	}
	out := args(obj(created)).only("id", "name", "parent_id")
	if !a.has("content") {
		return out, nil
	}
	steps := newSteps()
	steps.do("primeira mensagem", func() (any, error) {
		return c.api(ctx, "POST "+roomChannel+"/messages", args{"channel_id": out["id"]}, nil, a.only("content"))
	})
	return steps.with(out), nil
}

func viewForum(ctx context.Context, c *caller, a args) (any, error) {
	settings, err := c.get(ctx, aForum, a, nil)
	if err != nil {
		return nil, err
	}
	posts, err := c.get(ctx, aForum+"/posts", a, toQuery(a.without("channel_id")))
	if err != nil {
		return nil, err
	}
	out := args(settings).only("guidelines", "default_sort", "require_tag", "tags")
	maps.Copy(out, obj(under(shapeTopic, "pinned", "posts")(posts)))
	return out, nil
}

func createPost(ctx context.Context, c *caller, a args) (any, error) {
	body := a.only("title", "content", "tag_ids", "gif_url", "mention_role_ids")
	uploaded, err := attach(ctx, c, a, "POST "+aForum+"/attachments")
	if err != nil {
		return nil, err
	}
	if len(uploaded) > 0 {
		body["attachment_ids"] = uploaded
	}
	return c.api(ctx, "POST "+aForum+"/posts", a, nil, body)
}

// editForum relê antes de gravar: a rota troca tudo, e etiqueta sem id é recriada.
func editForum(ctx context.Context, c *caller, a args) (any, error) {
	changes := a.without("channel_id")
	if len(changes) == 0 {
		return nil, errors.New("nada para mudar: mande pelo menos um campo além de channel_id")
	}
	body, err := c.get(ctx, aForum, a, nil)
	if err != nil {
		return nil, err
	}
	maps.Copy(body, changes)
	return c.api(ctx, "PUT "+aForum, a, nil, body)
}
