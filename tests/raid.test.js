import { describe, test, expect } from 'vitest';
import { prochainId } from '../src/raid.js';

// Fabrique des éléments réduits à ce dont prochainId a besoin : leur id et leur type.
function elements(...ids) {
  const TYPE_DU_PREFIXE = { ACT: 'action', RSK: 'risque', PB: 'probleme', DEC: 'decision' };
  return ids.map((id) => ({ id, type: TYPE_DU_PREFIXE[id.split('-')[0]] }));
}

describe('prochainId', () => {
  test('dans un registre vide, la première action est ACT-1', () => {
    expect(prochainId([], 'action')).toBe('ACT-1');
  });

  test.each([
    ['risque', 'RSK-1'],
    ['probleme', 'PB-1'],
    ['decision', 'DEC-1'],
  ])('dans un registre vide, le premier élément de type %s est %s', (type, attendu) => {
    expect(prochainId([], type)).toBe(attendu);
  });

  test('après ACT-1 et ACT-2, la prochaine action est ACT-3', () => {
    expect(prochainId(elements('ACT-1', 'ACT-2'), 'action')).toBe('ACT-3');
  });

  test('la numérotation est propre à chaque type : après deux actions, le premier risque est RSK-1', () => {
    expect(prochainId(elements('ACT-1', 'ACT-2'), 'risque')).toBe('RSK-1');
  });

  test('le numéro suit le plus grand existant, pas le nombre d’éléments : après ACT-1 et ACT-5, ACT-6', () => {
    expect(prochainId(elements('ACT-1', 'ACT-5'), 'action')).toBe('ACT-6');
  });
});
