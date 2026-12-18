/**
 * Evaluator SIGUR de expresii numerice pentru modelele libere (ex. „L - 2*t”, „(L - t) / n”, „max(3, r/2)”).
 * Fără eval/Function: doar numere, parametri, + - * / % ^, paranteze și câteva funcții (unghiuri în grade).
 */
const FUNCS: Record<string, (...a: number[]) => number> = {
  min: Math.min, max: Math.max, abs: Math.abs, sqrt: Math.sqrt, round: Math.round, floor: Math.floor, ceil: Math.ceil,
  sin: (d) => Math.sin((d * Math.PI) / 180), cos: (d) => Math.cos((d * Math.PI) / 180), tan: (d) => Math.tan((d * Math.PI) / 180),
}
const CONSTS: Record<string, number> = { pi: Math.PI, PI: Math.PI }

export class ExprError extends Error {}

type Tok = { t: 'num'; v: number } | { t: 'id'; v: string } | { t: 'op'; v: string }

function tokenize(src: string): Tok[] {
  const out: Tok[] = []
  const s = src.replace(/,(?=\d)/g, '.') // „2,5” → 2.5 (doar între cifre)
  let i = 0
  while (i < s.length) {
    const c = s[i]!
    if (/\s/.test(c)) { i++; continue }
    const num = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(s.slice(i))
    if (num) { out.push({ t: 'num', v: parseFloat(num[0]) }); i += num[0].length; continue }
    const id = /^[a-zA-Z_][a-zA-Z0-9_]*/.exec(s.slice(i))
    if (id) { out.push({ t: 'id', v: id[0] }); i += id[0].length; continue }
    if ('+-*/%^(),'.includes(c)) { out.push({ t: 'op', v: c }); i++; continue }
    throw new ExprError(`Caracter neașteptat „${c}” în „${src}”`)
  }
  return out
}

/** Evaluează expresia cu variabilele date. Gol → `fallback`. */
export function evalExpr(src: string | number | undefined, vars: Record<string, number>, fallback = 0): number {
  if (typeof src === 'number') return src
  if (src === undefined || !String(src).trim()) return fallback
  if (String(src).length > 300) throw new ExprError('Expresie prea lungă')
  const toks = tokenize(String(src))
  let pos = 0
  const peek = () => toks[pos]
  const isOp = (v: string) => { const t = peek(); return t?.t === 'op' && t.v === v }
  const expect = (v: string) => { if (!isOp(v)) throw new ExprError(`Lipsește „${v}” în „${src}”`); pos++ }

  const primary = (): number => {
    const t = toks[pos++]
    if (!t) throw new ExprError(`Expresie incompletă: „${src}”`)
    if (t.t === 'num') return t.v
    if (t.t === 'op' && t.v === '(') { const v = sum(); expect(')'); return v }
    if (t.t === 'op' && t.v === '-') return -unary()
    if (t.t === 'op' && t.v === '+') return unary()
    if (t.t === 'id') {
      if (isOp('(')) {
        const f = FUNCS[t.v]
        if (!f) throw new ExprError(`Funcție necunoscută „${t.v}”`)
        pos++
        const args: number[] = []
        if (!isOp(')')) { args.push(sum()); while (isOp(',')) { pos++; args.push(sum()) } }
        expect(')')
        return f(...args)
      }
      if (t.v in vars) return vars[t.v]!
      if (t.v in CONSTS) return CONSTS[t.v]!
      throw new ExprError(`Parametru necunoscut „${t.v}”`)
    }
    throw new ExprError(`Expresie invalidă: „${src}”`)
  }
  const unary = (): number => primary()
  const power = (): number => { const b = unary(); if (isOp('^')) { pos++; return Math.pow(b, power()) } return b }
  const product = (): number => {
    let v = power()
    while (isOp('*') || isOp('/') || isOp('%')) {
      const op = (toks[pos++] as { v: string }).v
      const r = power()
      v = op === '*' ? v * r : op === '/' ? v / r : v % r
    }
    return v
  }
  const sum = (): number => {
    let v = product()
    while (isOp('+') || isOp('-')) { const op = (toks[pos++] as { v: string }).v; const r = product(); v = op === '+' ? v + r : v - r }
    return v
  }
  const v = sum()
  if (pos < toks.length) throw new ExprError(`Expresie invalidă: „${src}”`)
  if (!Number.isFinite(v)) throw new ExprError(`Rezultat invalid pentru „${src}”`)
  return v
}
