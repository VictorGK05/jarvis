import { EXAMPLES } from '../brain/parser'
import { TEMPLATES } from '../design/templates'
import { MATERIAL_IDS } from '../design/materials'
import type { AiContext } from './types'

/** Schema JSON a răspunsului (structured output — Claude și Gemini). */
export const RESULT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['kind', 'command', 'answer', 'design'],
  properties: {
    kind: { type: 'string', enum: ['command', 'answer', 'design'] },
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
2. kind="design" — dacă cere un obiect de printat 3D nou. Alege cel mai potrivit șablon și dă parametri în mm (doar cheile șablonului,
   în limite), materialul potrivit utilizării și un nume scurt în română. Șabloane:
${templatesText()}
3. kind="answer" — pentru orice altceva (întrebări generale, sfaturi, conversație): răspuns scurt (max. 3 propoziții), politicos,
   în română, în stilul lui Jarvis. Nu inventa date despre taskurile sau notițele utilizatorului — nu le vezi.

Câmpurile nefolosite: "" pentru text și {"templateId":"cutie","name":"","material":"PLA","params":[]} pentru design.`
}

/** Partea variabilă (data, proiectele) — după instrucțiunile fixe. */
export function userPrompt(text: string, ctx: AiContext): string {
  const d = new Date(ctx.now)
  const zi = d.toLocaleDateString('ro-RO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const ora = d.toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' })
  return `Acum: ${zi}, ora ${ora}. Utilizatorul e numit „${ctx.addressAs}”. Proiecte existente: ${ctx.projects.join(', ') || 'niciunul'}.
${ctx.localGuess ? `Parserul local a înțeles: ${ctx.localGuess} (poate greși).\n` : ''}Mesajul utilizatorului: ${text}`
}
