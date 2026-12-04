import { describe, expect, it } from 'vitest'
import { parseInteger, parseNumber, parseShape, shapesEqual } from '../lib/normalizeAnswer'
import { checkField } from '../lib/scoring'

const ok = <T,>(v: T) => ({ status: 'ok', value: v })

describe('parseShape', () => {
  it('(83, 10) = [83,10] = 83,10', () => {
    expect(parseShape('(83, 10)')).toEqual(ok([83, 10]))
    expect(parseShape('[83,10]')).toEqual(ok([83, 10]))
    expect(parseShape(' 83 , 10 ')).toEqual(ok([83, 10]))
  })
  it('(83,) = 83 = [83] but != (83,1)', () => {
    for (const s of ['(83,)', '83', '[83]', '(83)']) expect(parseShape(s)).toEqual(ok([83]))
    const a = parseShape('(83,)')
    const b = parseShape('(83,1)')
    expect(a.status === 'ok' && b.status === 'ok' && shapesEqual(a.value, b.value)).toBe(false)
  })
  it('rejects garbage and keeps significant zeros', () => {
    for (const s of ['abc', '(83,,10)', '(83, -1)', '(8.5, 2)', '((83,10))', '(83, 10', '()', ',']) expect(parseShape(s).status).toBe('invalid')
    expect(parseShape('')).toEqual({ status: 'empty' })
    expect(parseShape('(10, 0)')).toEqual(ok([10, 0]))
    expect(parseShape('(100,)')).toEqual(ok([100]))
  })
})

describe('parseInteger', () => {
  it('strict integers only', () => {
    expect(parseInteger('42')).toEqual(ok(42))
    expect(parseInteger(' -3 ')).toEqual(ok(-3))
    expect(parseInteger('0')).toEqual(ok(0))
    for (const s of ['8abc', 'abc', '1.5', '1e3', '0x10', '4 2']) expect(parseInteger(s).status).toBe('invalid')
    expect(parseInteger('')).toEqual({ status: 'empty' })
    expect(parseInteger('   ')).toEqual({ status: 'empty' })
  })
})

describe('parseNumber', () => {
  it('decimal point or comma, rejects NaN/Infinity', () => {
    expect(parseNumber('0,75')).toEqual(ok(0.75))
    expect(parseNumber('0.75')).toEqual(ok(0.75))
    expect(parseNumber('.5')).toEqual(ok(0.5))
    expect(parseNumber('1e-3')).toEqual(ok(0.001))
    for (const s of ['NaN', 'Infinity', '-Infinity', '8abc', '1,2,3', '1.2.3', 'abc']) expect(parseNumber(s).status).toBe('invalid')
    expect(parseNumber('')).toEqual({ status: 'empty' })
  })
})

describe('checkField tolerance', () => {
  const f = { id: 'x', label: 'x', explanation: 'x', kind: 'number' as const, expected: 0.8333333333333334, tolerance: 0.0001 }
  it('within / outside tolerance', () => {
    expect(checkField(f, '0,8333').status).toBe('correct')
    expect(checkField(f, '0.833').status).toBe('incorrect')
    expect(checkField({ ...f, tolerance: undefined }, '0.8333').status).toBe('incorrect') // default 1e-6
    expect(checkField(f, 'abc').status).toBe('invalid')
    expect(checkField(f, '').status).toBe('unanswered')
  })
})
