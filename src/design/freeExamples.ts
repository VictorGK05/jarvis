/** Exemple de modele libere (pornire rapidă fără AI și pentru teste). Format: vezi free.ts. */
const P = (o: Record<string, string>) => ({ op: 'add', ...o })

export const FREE_EXAMPLES = [
  {
    name: 'Matriță pentru bilă',
    material: 'PETG',
    spec: {
      description: 'Jumătate de matriță: bloc cu cavitate semisferică și 4 găuri pentru știfturi de aliniere.',
      params: [
        { key: 'L', label: 'Latura blocului', unit: 'mm', min: 30, max: 200, value: 60 },
        { key: 'H', label: 'Înălțime', unit: 'mm', min: 10, max: 100, value: 30 },
        { key: 'D', label: 'Diametrul bilei', unit: 'mm', min: 5, max: 80, value: 30 },
        { key: 'g', label: 'Gaură știft', unit: 'mm', min: 2, max: 8, value: 4 },
      ],
      parts: [
        P({ label: 'bloc', shape: 'box', w: 'L', d: 'L', h: 'H' }),
        P({ label: 'cavitate', op: 'sub', shape: 'sphere', x: 'L/2', y: 'L/2', z: 'H', r: 'D/2' }),
        P({ label: 'găuri față', op: 'sub', shape: 'cylinder', x: '6', y: '6', z: '-1', r: 'g/2', h: 'H+2', count: '2', dx: 'L-12' }),
        P({ label: 'găuri spate', op: 'sub', shape: 'cylinder', x: '6', y: 'L-6', z: '-1', r: 'g/2', h: 'H+2', count: '2', dx: 'L-12' }),
      ],
      functional: true, supports: false,
      orientation: 'Cu cavitatea în sus.',
      limits: [
        { expr: 'L - D - 4*g - 8', msg: 'bila e prea mare pentru bloc (lasă loc de pereți și știfturi).' },
        { expr: 'H - D/2 - 2', msg: 'blocul e prea jos pentru bilă.' },
      ],
      notes: ['Printați două bucăți; știfturile (ex. cuie de 4 mm) aliniază jumătățile.', 'Pentru rășină/ghips ungeți cavitatea cu vaselină.'],
    },
  },
  {
    name: 'Placă de montaj',
    material: 'PETG',
    spec: {
      description: 'Placă dreptunghiulară cu găuri de șurub înecate (con) în colțuri.',
      params: [
        { key: 'L', label: 'Lungime', unit: 'mm', min: 30, max: 250, value: 100 },
        { key: 'W', label: 'Lățime', unit: 'mm', min: 20, max: 200, value: 60 },
        { key: 't', label: 'Grosime', unit: 'mm', min: 2, max: 15, value: 4 },
        { key: 's', label: 'Diametru șurub', unit: 'mm', min: 2, max: 8, value: 4 },
        { key: 'm', label: 'Margine găuri', unit: 'mm', min: 4, max: 30, value: 8 },
      ],
      parts: [
        P({ label: 'placă', shape: 'box', w: 'L', d: 'W', h: 't' }),
        P({ label: 'găuri', op: 'sub', shape: 'cylinder', x: 'm', y: 'm', z: '-1', r: 's/2+0.2', h: 't+2', count: '2', dx: 'L-2*m' }),
        P({ label: 'găuri', op: 'sub', shape: 'cylinder', x: 'm', y: 'W-m', z: '-1', r: 's/2+0.2', h: 't+2', count: '2', dx: 'L-2*m' }),
        P({ label: 'înecare', op: 'sub', shape: 'cone', x: 'm', y: 'm', z: 't-s/2', r: 's/2', r2: 's', h: 's/2+0.01', count: '2', dx: 'L-2*m' }),
        P({ label: 'înecare', op: 'sub', shape: 'cone', x: 'm', y: 'W-m', z: 't-s/2', r: 's/2', r2: 's', h: 's/2+0.01', count: '2', dx: 'L-2*m' }),
      ],
      functional: true, supports: false,
      orientation: 'Culcată, cu înecările în sus.',
      notes: ['Găurile au +0,4 mm toleranță pentru șurub.'],
    },
  },
]
