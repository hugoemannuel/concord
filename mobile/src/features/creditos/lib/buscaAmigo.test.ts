import { filterFriends } from './buscaAmigo'

const bia = { username: 'bia', display_name: 'Beatriz' }
const joao = { username: 'jp', display_name: 'João Pedro' }

it('acha pelo usuário ou pelo nome, sem acento nem maiúsculas; vazia mostra todos', () => {
  expect(filterFriends([bia, joao], '  JOAO ')).toEqual([joao])
  expect(filterFriends([bia, joao], 'bi')).toEqual([bia])
  expect(filterFriends([bia, joao], ' ')).toEqual([bia, joao])
  expect(filterFriends([bia, joao], 'zé')).toEqual([])
})
