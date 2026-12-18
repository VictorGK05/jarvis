import { EXAMPLES } from '../brain/parser'
import { TEMPLATES } from '../design/templates'
import { MATERIAL_IDS } from '../design/materials'
import { FREE_EXAMPLES } from '../design/freeExamples'
import type { AiContext } from './types'

const S = { type: 'string' } as const
const PART_FIELDS = ['label', 'op', 'shape', 'x', 'y', 'z', 'w', 'd', 'h', 'r', 'r2', 'points', 'rx', 'ry', 'rz', 'count', 'dx', 'dy', 'dz'] as const
const obj = (props: Record<string, unknown>) => ({ type: 'object', additionalProperties: false, required: Object.keys(props), properties: props })

/** Schema modelului liber (vezi free.ts). Toate câmpurile piesei sunt texte (expresii); "" = nefolosit. */
const FREE_SCHEMA = obj({
  name: S, material: { type: 'string', enum: MATERIAL_IDS }, edit: { type: 'boolean' }, summary: S,
  spec: obj({
    description: S,
    params: { type: 'array', items: obj({ key: S, label: S, unit: { type: 'string', enum: ['mm', '°', 'buc'] }, min: { type: 'number' }, max: { type: 'number' }, value: { type: 'number' } }) },
    parts: { type: 'array', items: obj(Object.fromEntries(PART_FIELDS.map((f) => [f, f === 'op' ? { type: 'string', enum: ['add', 'sub'] } : f === 'shape' ? { type: 'string', enum: ['box', 'cylinder', 'cone', 'sphere', 'prism'] } : S]))) },
    functional: { type: 'boolean' }, supports: { type: 'boolean' }, orientation: S,
    notes: { type: 'array', items: S },
    limits: { type: 'array', items: obj({ expr: S, msg: S }) },
  }),
})

/** Schema JSON a răspunsului (structured output — Claude și Gemini). */
export const RESULT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['kind', 'command', 'answer', 'design', 'free'],
  properties: {
    kind: { type: 'string', enum: ['command', 'answer', 'design', 'free'] },
    command: { type: 'string', description: 'pentru kind=command: comanda reformulată, în română; altfel ""' },
    answer: { type: 'string', description: 'pentru kind=answer: răspunsul, în română; altfel ""' },
    design: {
      type: 'object',
      additionalProperties: false,
      required: ['templateId', 'name', 'material', 'params'],
      properties: {
        templateId: { type: 'string', enum: TEMPLATES.map((t) => t.id) },
        name: { type: 'string' },
        material: { type: 'string', enum: MATERIAL_IDS },
        params: {
          type: 'array',
          items: { type: 'object', additionalProperties: false, required: ['key', 'value'], properties: { key: { type: 'string' }, value: { type: 'number' } } },
        },
      },
    },
    free: FREE_SCHEMA,
  },
} as const

const templatesText = () => TEMPLATES.map((t) =>
  `- ${t.id} („${t.name}”: ${t.description}) parametri: ${t.params.map((p) => `${p.key}=${p.label} ${p.min}–${p.max} ${p.unit}, implicit ${p.default}`).join('; ')}`).join('\n')

/** Instrucțiunile fixe (identice la fiecare cerere). */
export function systemPrompt(): string {
  return `Ești creierul de rezervă al lui J.A.R.V.I.S., asistentul personal al lui Vic (aplicație în limba română).
Primești mesajul utilizatorului (scris sau dictat, poate cu greșeli de recunoaștere vocală). Alege UNA dintre variante și răspunde DOAR cu JSON după schemă.
Dacă mesajul cere ceva ce aplicația știe face (taskuri, notițe, proiecte, obiceiuri, focus, vreme, briefing, căutare, design 3D, navigare, anulare), alege ÎNTOTDEAUNA kind="command" — aplicația are datele reale, tu nu.

1. kind="command" — dacă mesajul cere o acțiune pe care aplicația o știe face. Rescrie-l ca o comandă simplă, în stilul exemplelor
   (păstrează titlurile, datele și orele exact cum le-a spus utilizatorul). Exemple de comenzi înțelese:
${EXAMPLES.map((e) => `   - ${e}`).join('\n')}
   - am făcut sport (bifează obiceiul) · caută <text> · unde am rămas · fă un backup · oprește focusul
   - pe designul deschis: mai înalt cu 2 cm · lățimea 80 mm · pereți de 3 mm · adaugă capac · fă-l din PETG · cât costă · exportă STL
2. kind="design" — dacă cere un obiect de printat 3D nou care e EXACT unul din șabloanele de mai jos (cutie simplă, suport etc.). Alege șablonul și dă parametri în mm (doar cheile șablonului,
   în limite), materialul potrivit utilizării și un nume scurt în română. Șabloane:
${templatesText()}
3. kind="free" — model 3D LIBER: pentru orice obiect sau matriță care nu e exact un șablon, sau când utilizatorul cere pe designul curent
   ceva ce parametrii lui nu pot face (găuri, decupaje, forme noi, piese în plus). edit=false → design nou; edit=true → înlocuiește designul curent
   (îl primești mai jos; păstrează ce nu se cere schimbat, aceleași chei de parametri). summary = o propoziție despre ce ai făcut.
${FREE_RULES}
4. kind="answer" — pentru orice altceva (întrebări generale, sfaturi, conversație): răspuns scurt (max. 3 propoziții), politicos,
   în română, în stilul lui Jarvis. Nu inventa date despre taskurile sau notițele utilizatorului — nu le vezi.

Câmpurile nefolosite: "" pentru text, {"templateId":"cutie","name":"","material":"PLA","params":[]} pentru design și
{"name":"","material":"PLA","edit":false,"summary":"","spec":{"description":"","params":[],"parts":[],"functional":true,"supports":false,"orientation":"","notes":[],"limits":[]}} pentru free.`
}

const FREE_RULES = `   Formatul modelului liber (spec):
   - params: dimensiunile pe care utilizatorul le poate ajusta cu slidere (key scurt: L, W, H, D, t, g, n…; label în română; unit mm / ° / buc;
     min/max realiste; value = ce a cerut utilizatorul). Pune ca parametru orice mărime spusă de utilizator și pe cele utile (perete, toleranță).
   - parts: piese; op "add" adună, op "sub" scade (găuri, cavități, decupaje — scăderile se aplică după toate adunările).
     Axe: X = lățime, Y = adâncime, Z = sus. Toate valorile sunt EXPRESII în mm peste chei: "L/2", "H-t", "max(3, D/4)", "sin(30)*R" (grade), "pi".
     box: x,y,z = colțul minim; w,d,h = dimensiuni pe X,Y,Z.  cylinder: x,y,z = centrul bazei; r = rază; h = înălțime pe Z.
     cone: ca cylinder, r = rază jos, r2 = rază sus (0 = vârf; con scăzut = teșitură/înecare).  sphere: x,y,z = centru; r.
     prism: points = contur în planul XY "x1,y1; x2,y2; …" (min. 3 puncte), extrudat pe Z cu h, poziția x,y,z = decalaj.
     rx,ry,rz = rotație în grade în jurul originii piesei (aplicată înainte de poziționare). count = repetări, dx/dy/dz = pasul dintre copii.
     Câmpurile nefolosite = "". O gaură trece prin tot: începe la z "-1" și are h "H+2". Max. 60 de piese.
   - Modelul e centrat și așezat automat pe platou. Pune piesele să se atingă/suprapună (fără bucăți plutitoare).
   - limits: reguli {expr, msg}: expr ≥ 0 altfel combinația e refuzată cu mesajul (ex. "L - D - 8" → "bila e prea mare pentru bloc").
   - functional: piesă mecanică (pereți/umplutură mai mari); supports: are nevoie de suporturi; orientation: cum se așază la print;
     notes: 1–3 sfaturi scurte de print/folosire. Materialul: PLA implicit, PETG pentru exterior/rezistență, TPU flexibil, ASA la soare.
   Exemplu (o matriță):
   ${JSON.stringify(FREE_EXAMPLES[0]!.spec)}`

/** Partea variabilă (data, proiectele) — după instrucțiunile fixe. */
export function userPrompt(text: string, ctx: AiContext): string {
  const d = new Date(ctx.now)
  const zi = d.toLocaleDateString('ro-RO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const ora = d.toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' })
  return `Acum: ${zi}, ora ${ora}. Utilizatorul e numit „${ctx.addressAs}”. Proiecte existente: ${ctx.projects.join(', ') || 'niciunul'}.
${ctx.design ? `Designul curent: ${JSON.stringify(ctx.design)}\n` : ''}${ctx.localGuess ? `Parserul local a înțeles: ${ctx.localGuess} (poate greși).\n` : ''}Mesajul utilizatorului: ${text}`
}
