import { expect, test } from 'vitest';
import { calculerCout, resumerCout, TARIFS } from '../src/cout-ia.js';
import { MODELES } from '../src/stockage-reglages.js';

const HAIKU = 'claude-haiku-5-5';
const SONNET = 'claude-sonnet-5-6';

test('chaque modèle proposé a un tarif, et le relevé est daté', () => {
  expect(Object.keys(TARIFS.modeles).sort()).toEqual(MODELES.map((modele) => modele.id).sort());
  expect(TARIFS.releveLe).toMatch(/^\d{4}-\d{2}-\d{2}$/);
});

test.each([
  [HAIKU, 3000, 1000, 0.0008], // 3000 × 0,10 $ + 1000 × 0,50 $ par million
  [SONNET, 3000, 1000, 0.016], // 3000 × 2 $ + 1000 × 10 $ par million
  [HAIKU, 100000, 0, 0.01],
  [HAIKU, 100001, 0, 0.0500005], // au-delà de 100 000 jetons envoyés, Haiku passe à 0,50 $ / 2,50 $
  [SONNET, 0, 0, 0],
])('%s : %i envoyés, %i reçus → %f $', (modele, entree, sortie, attendu) => {
  const cout = calculerCout(modele, { input_tokens: entree, output_tokens: sortie });
  expect(cout.envoyes).toBe(entree);
  expect(cout.recus).toBe(sortie);
  expect(cout.dollars).toBeCloseTo(attendu, 8);
});

test.each([undefined, null, {}, { input_tokens: 'x', output_tokens: 3 }])('usage absent ou illisible (%j) : null', (usage) => {
  expect(calculerCout(HAIKU, usage)).toBeNull();
});

test('le résumé se lit en français, sans arrondir un petit coût à zéro', () => {
  const lisible = (texte) => texte.replace(/\s/g, ' '); // les espaces des milliers sont insécables
  expect(lisible(resumerCout({ envoyes: 3000, recus: 1000, dollars: 0.0008 }))).toBe(
    'Jetons envoyés : 3 000 · reçus : 1 000 · coût estimé : 0,0008 $',
  );
  expect(lisible(resumerCout({ envoyes: 3000, recus: 1000, dollars: 0.016 }))).toContain('0,016 $');
});
