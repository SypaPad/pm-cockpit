// @vitest-environment jsdom
import { beforeEach, describe, expect, test } from 'vitest';
import { charger, enregistrer } from '../src/stockage.js';

const CLE = 'pm-cockpit.projets';

const projetA = { id: 'a', titre: 'Migration CRM', pm: 'Alice Martin', debut: '2026-12-01', fin: null, meteo: 'vert' };
const projetB = { id: 'b', titre: 'Refonte intranet', pm: 'Bruno Petit', debut: '2026-10-15', fin: '2027-06-30', meteo: 'orange' };
const projetC = { id: 'c', titre: 'Audit sécurité', pm: 'Chloé Durand', debut: '2026-09-01', fin: '2026-09-01', meteo: 'rouge' };

function stocker(valeur) {
  localStorage.setItem(CLE, typeof valeur === 'string' ? valeur : JSON.stringify(valeur));
}

const LISTE_VIDE = { projets: [], ecartes: 0 };

beforeEach(() => {
  localStorage.clear();
});

describe('enregistrement et rechargement', () => {
  test('les projets enregistrés sont retrouvés à l’identique', () => {
    enregistrer([projetA, projetB, projetC]);

    expect(charger()).toEqual({ projets: [projetA, projetB, projetC], ecartes: 0 });
  });

  test('les projets sont écrits en JSON sous la clé pm-cockpit.projets', () => {
    enregistrer([projetA]);

    expect(JSON.parse(localStorage.getItem(CLE))).toEqual([projetA]);
  });
});

describe('contenu inutilisable → liste vide', () => {
  test('rien d’enregistré', () => {
    expect(charger()).toEqual(LISTE_VIDE);
  });

  test('JSON corrompu', () => {
    stocker('[{"id": "a", "titre": ');
    expect(charger()).toEqual(LISTE_VIDE);
  });

  test.each([
    ['un objet', {}],
    ['un texte', 'texte'],
    ['null', null],
    ['un nombre', 42],
  ])('contenu qui n’est pas une liste : %s', (_nom, contenu) => {
    stocker(JSON.stringify(contenu));
    expect(charger()).toEqual(LISTE_VIDE);
  });
});

describe('projet illisible → écarté seul, les autres sont gardés', () => {
  test('une météo inconnue écarte seulement ce projet', () => {
    stocker([projetA, { ...projetB, meteo: 'bleu' }, projetC]);

    expect(charger()).toEqual({ projets: [projetA, projetC], ecartes: 1 });
  });

  const { meteo: _m, ...sansMeteo } = projetB;
  const { id: _i, ...sansId } = projetB;
  const { pm: _p, ...sansPm } = projetB;
  const { fin: _f, ...sansFin } = projetB;

  test.each([
    ['élément null', null],
    ['élément nombre', 42],
    ['élément texte', 'Refonte intranet'],
    ['météo absente', sansMeteo],
    ['id absent', sansId],
    ['id vide', { ...projetB, id: '' }],
    ['titre fait d’espaces', { ...projetB, titre: '   ' }],
    ['nom du PM absent', sansPm],
    ['fin avant le début', { ...projetB, fin: '2026-10-14' }],
    ['date de début au mauvais format', { ...projetB, debut: '15/10/2026' }],
    ['date de fin au mauvais format', { ...projetB, fin: '30/06/2027' }],
    ['date de fin absente au lieu de null', sansFin],
  ])('%s', (_nom, illisible) => {
    stocker([projetA, illisible, projetC]);

    expect(charger()).toEqual({ projets: [projetA, projetC], ecartes: 1 });
  });

  test('plusieurs projets illisibles sont tous comptés', () => {
    stocker([{ ...projetA, meteo: 'bleu' }, projetB, null]);

    expect(charger()).toEqual({ projets: [projetB], ecartes: 2 });
  });
});
