package boasvindas

import (
	"errors"
	"maps"
	"slices"
	"testing"

	"gin-quickstart/backend/internal/permission"
)

const everyoneBits = permission.DefaultEveryone

// turma: "gerente" cuida dos cargos (posição 5), "editor" só do servidor.
func turma() *permission.Snapshot {
	return permission.NewSnapshot("s1", "dono", everyoneBits).
		WithRole("gerente", 5, permission.ManageRoles|permission.ManageServer).
		WithRole("editor", 4, permission.ManageServer).
		WithRole("alto", 9, 0).
		WithRole("jogador", 1, 0).
		WithRole("ouvinte", 2, permission.Speak).
		WithRole("mod", 3, permission.ManageMessages).
		WithRole("adm", 3, permission.Administrator).
		WithRole("porteiro", 3, 0).
		WithRole("curador", 3, 0).
		WithRole("agenda", 3, 0).
		WithMember("dono").WithMember("gil", "gerente").WithMember("edu", "editor").WithMember("ana").
		WithChannel("geral", permission.ChannelText).
		WithChannel("sala", permission.ChannelText,
			permission.Overwrite{TargetType: permission.TargetRole, TargetID: "porteiro", Allow: permission.ManageMessages},
			permission.Overwrite{TargetType: permission.TargetRole, TargetID: "jogador", Allow: permission.ViewChannel}).
		WithCategory("cat", permission.Overwrite{TargetType: permission.TargetRole, TargetID: "curador", Allow: permission.MuteMembers})
}

func rules(snap *permission.Snapshot) roleRules {
	return roleRules{snap: snap, events: map[string]bool{"agenda": true}}
}

func withRoles(ids ...string) Config {
	cfg := emptyConfig()
	cfg.Questions = []Question{{ID: "q1", Options: []Option{{ID: "o1", RoleIDs: ids}}}}
	return cfg
}

func TestCargoPoderosoNuncaEntraNumaResposta(t *testing.T) {
	r := rules(turma())
	for role, want := range map[string]bool{
		"jogador": false, "ouvinte": false, // o mesmo que um membro comum já tem
		"mod": true, "adm": true, "editor": true,
		"porteiro": true, // modera num canal só
		"curador":  true, // modera numa categoria só
		"agenda":   true, // mexe nos eventos
	} {
		if got := r.powerful(role); got != want {
			t.Errorf("powerful(%s) = %v, quer %v", role, got, want)
		}
		// Nem o dono escapa.
		_, err := r.assign(withRoles(role), nil, "dono")
		if errors.Is(err, ErrRolePower) != want {
			t.Errorf("assign(%s) = %v", role, err)
		}
	}
}

func TestAssignRespeitaAHierarquiaDeQuemSalva(t *testing.T) {
	r := rules(turma())
	cases := []struct {
		name  string
		role  string
		old   map[string]string
		actor string
		want  string
		err   error
	}{
		{"o dono põe qualquer cargo", "alto", nil, "dono", "dono", nil},
		{"quem gerencia cargos põe os de baixo", "jogador", nil, "gil", "gil", nil},
		{"e não os de cima", "alto", nil, "gil", "", ErrRoleHierarchy},
		{"sem Gerenciar cargos não põe nenhum", "jogador", nil, "edu", "", ErrRoleHierarchy},
		{"mas salva o que já estava lá", "alto", map[string]string{"alto": "dono"}, "edu", "dono", nil},
		{"quem pôs saiu: passa para quem salva e pode", "jogador", map[string]string{"jogador": "saiu"}, "gil", "gil", nil},
		{"quem pôs saiu e quem salva não pode: fica como está", "jogador", map[string]string{"jogador": "saiu"}, "edu", "saiu", nil},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got, err := r.assign(withRoles(tc.role), tc.old, tc.actor)
			if !errors.Is(err, tc.err) || got[tc.role] != tc.want {
				t.Errorf("assign = %v, %v; quer %q, %v", got, err, tc.want, tc.err)
			}
		})
	}
}

func TestQuemPosOCargoSoDevendoOAceiteContinuaValendo(t *testing.T) {
	if !rules(turma().WithUnaccepted("gil")).canGive("gil", "jogador") {
		t.Error("um novo aceite pendente não tira o posto de quem pôs o cargo")
	}
}

func TestDaParaDesligarComCargoQueGanhouModeracao(t *testing.T) {
	r, cfg, old := rules(turma()), withRoles("mod"), map[string]string{"mod": "dono"}
	if got, err := r.assign(cfg, old, "edu"); err != nil || got["mod"] != "dono" {
		t.Errorf("desligada = %v, %v", got, err)
	}
	cfg.Enabled = true
	if _, err := r.assign(cfg, old, "dono"); !errors.Is(err, ErrRolePower) {
		t.Errorf("ligada = %v, quer ErrRolePower", err)
	}
}

func TestProblems(t *testing.T) {
	cfg := withRoles("jogador", "mod", "alto", "ouvinte")
	cfg.RoleSetters = map[string]string{"jogador": "gil", "mod": "dono", "alto": "gil", "ouvinte": "saiu"}
	want := map[string]string{"mod": ProblemPower, "alto": ProblemHierarchy, "ouvinte": ProblemHierarchy}
	if got := rules(turma()).problems(cfg); !maps.Equal(got, want) {
		t.Errorf("problems = %v, quer %v", got, want)
	}
}

func TestDropMissing(t *testing.T) {
	cfg := withRoles("everyone", "jogador", "apagado")
	rules(turma()).dropMissing(cfg)
	if got := cfg.roleIDs(); !slices.Equal(got, []string{"jogador"}) {
		t.Errorf("sobrou %v, quer só o que existe e dá para dar", got)
	}
}
