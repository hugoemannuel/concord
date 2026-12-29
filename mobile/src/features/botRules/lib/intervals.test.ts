import { INTERVALS, intervalText } from './intervals'

it('os intervalos em palavras', () => {
  expect(INTERVALS.map(intervalText)).toEqual(['5 minutos', '10 minutos', '15 minutos', '30 minutos', '1 hora', '2 horas', '3 horas', '6 horas', '12 horas', '1 dia', '1 semana'])
  expect(intervalText(45)).toBe('45 minutos')
})
