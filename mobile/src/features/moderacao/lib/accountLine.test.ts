import { accountLine } from './accountLine'

it('diz em quem a ação cai, com o que o servidor mandou', () => {
  expect(accountLine({ reported_name: 'Bia', reported_username: 'bia' })).toBe('Bia (@bia)')
  expect(accountLine({ reported_name: null, reported_username: 'bia' })).toBe('@bia')
  expect(accountLine({ reported_name: 'Bia' })).toBe('Bia')
  expect(accountLine({})).toBe('')
})
