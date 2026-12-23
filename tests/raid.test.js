import { beforeEach, describe, test, expect } from 'vitest';
import {
  ajouterElement,
  clore,
  criticite,
  filtrerElements,
  listePorteurs,
  modifierElement,
  prochainId,
  registreDuProjet,
  remplacerRegistre,
  supprimerRegistre,
  texteHistorique,
  validerElement,
} from '../src/raid.js';

// Fabrique des éléments réduits à ce dont prochainId a besoin : leur id et leur type.
function elements(...ids) {
  const TYPE_DU_PREFIXE = { ACT: 'action', RSK: 'risque', PB: 'probleme', DEC: 'decision' };
  return ids.map((id) => ({ id, type: TYPE_DU_PREFIXE[id.split('-')[0]] }));
}

// Les dates sont passées en paramètre : pas besoin de fausse horloge.
const LUNDI = '2026-12-21';
const MARDI = '2026-12-22';
const MERCREDI = '2026-12-23';

const saisie = { type: 'action', intitule: 'Valider le budget', porteur: 'Alice Martin', echeance: '2027-01-15' };

// Un registre qui contient une seule action, créée lundi.
function unRegistre(donnees = saisie) {
  return ajouterElement([], donnees, LUNDI).elements;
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

describe('validerElement', () => {
  const complet = { type: 'risque', intitule: 'Retard fournisseur', porteur: '', echeance: null, statut: 'ouvert' };

  test('un élément complet est valide', () => {
    expect(validerElement(complet)).toEqual([]);
  });

  test.each([
    ['vide', ''],
    ['fait d’espaces', '   '],
  ])('intitulé %s → champ obligatoire', (_nom, intitule) => {
    expect(validerElement({ ...complet, intitule })).toEqual(['Champs obligatoires à remplir : Intitulé.']);
  });

  test('type absent → champ obligatoire', () => {
    expect(validerElement({ ...complet, type: '' })).toEqual(['Champs obligatoires à remplir : Type.']);
  });

  test('type inconnu → message qui liste les types', () => {
    expect(validerElement({ ...complet, type: 'opportunite' })).toEqual([
      'Type invalide : choisir parmi Action, Risque, Problème, Décision.',
    ]);
  });

  test('type et intitulé absents → un seul message qui cite les deux', () => {
    expect(validerElement({ ...complet, type: '', intitule: '' })).toEqual([
      'Champs obligatoires à remplir : Type, Intitulé.',
    ]);
  });

  test('échéance au mauvais format → erreur ; sans échéance, c’est valide', () => {
    expect(validerElement({ ...complet, echeance: '21/12/2026' })).toEqual([
      'Échéance invalide : format attendu AAAA-MM-JJ.',
    ]);
    expect(validerElement({ ...complet, echeance: '2026-12-21' })).toEqual([]);
  });

  test('statut inconnu → erreur', () => {
    expect(validerElement({ ...complet, statut: 'annule' })).toEqual([
      'Statut invalide : choisir parmi Ouvert, En cours, Clos.',
    ]);
  });
});

describe('ajouterElement', () => {
  test('un élément valide reçoit son id, le statut Ouvert, la source et la ligne « créé »', () => {
    const depart = [];
    const { elements: registre, erreurs } = ajouterElement(depart, saisie, LUNDI);

    expect(erreurs).toEqual([]);
    expect(depart).toEqual([]);
    expect(registre).toEqual([
      {
        id: 'ACT-1',
        type: 'action',
        intitule: 'Valider le budget',
        porteur: 'Alice Martin',
        echeance: '2027-01-15',
        statut: 'ouvert',
        source: 'saisie manuelle',
        historique: [{ date: LUNDI, texte: 'créé' }],
      },
    ]);
  });

  test('intitulé et porteur sont nettoyés de leurs espaces ; une échéance vide devient null', () => {
    const [element] = unRegistre({ type: 'risque', intitule: '  Retard  ', porteur: '  Bruno  ', echeance: '' });

    expect(element).toMatchObject({ intitule: 'Retard', porteur: 'Bruno', echeance: null });
  });

  test('porteur et échéance sont facultatifs', () => {
    const { erreurs } = ajouterElement([], { type: 'decision', intitule: 'Choisir l’hébergeur' }, LUNDI);

    expect(erreurs).toEqual([]);
  });

  test('les ids se suivent par type : action, action, risque → ACT-1, ACT-2, RSK-1', () => {
    let registre = [];
    for (const type of ['action', 'action', 'risque']) {
      registre = ajouterElement(registre, { type, intitule: 'Élément' }, LUNDI).elements;
    }

    expect(registre.map((element) => element.id)).toEqual(['ACT-1', 'ACT-2', 'RSK-1']);
  });

  test('un statut fourni est ignoré : un élément est toujours créé Ouvert', () => {
    const [element] = unRegistre({ ...saisie, statut: 'clos' });

    expect(element.statut).toBe('ouvert');
  });

  test('saisie invalide : erreurs, et la liste est rendue telle quelle', () => {
    const depart = unRegistre();
    const resultat = ajouterElement(depart, { type: 'action', intitule: '' }, LUNDI);

    expect(resultat.erreurs).toEqual(['Champs obligatoires à remplir : Intitulé.']);
    expect(resultat.elements).toBe(depart);
  });
});

describe('modifierElement', () => {
  test('intitulé, porteur, échéance et statut sont modifiés, sans toucher à la liste de départ', () => {
    const depart = unRegistre();
    const changements = { intitule: 'Valider le budget 2027', porteur: 'Bruno Petit', echeance: '', statut: 'en-cours' };
    const { elements: registre, erreurs } = modifierElement(depart, 'ACT-1', changements, MARDI);

    expect(erreurs).toEqual([]);
    expect(depart[0].intitule).toBe('Valider le budget');
    expect(registre[0]).toMatchObject({
      id: 'ACT-1',
      type: 'action',
      intitule: 'Valider le budget 2027',
      porteur: 'Bruno Petit',
      echeance: null,
      statut: 'en-cours',
      source: 'saisie manuelle',
    });
  });

  test('l’id et le type ne changent pas, même s’ils sont fournis', () => {
    const { elements: registre } = modifierElement(unRegistre(), 'ACT-1', { id: 'RSK-9', type: 'risque' }, MARDI);

    expect(registre[0]).toMatchObject({ id: 'ACT-1', type: 'action' });
  });

  test('une ligne datée par champ changé, à la suite de « créé »', () => {
    const changements = { intitule: 'Autre', porteur: 'Bruno Petit', echeance: '2027-02-01', statut: 'en-cours' };
    const { elements: registre } = modifierElement(unRegistre(), 'ACT-1', changements, MARDI);

    expect(registre[0].historique).toEqual([
      { date: LUNDI, texte: 'créé' },
      { date: MARDI, texte: 'intitulé modifié' },
      { date: MARDI, texte: 'porteur modifié' },
      { date: MARDI, texte: 'échéance modifiée' },
      { date: MARDI, texte: 'statut En cours' },
    ]);
  });

  test('sans changement réel (mêmes valeurs, espaces en plus), aucune ligne n’est ajoutée', () => {
    const depart = unRegistre();
    const { elements: registre, erreurs } = modifierElement(depart, 'ACT-1', { ...saisie, intitule: ' Valider le budget ' }, MARDI);

    expect(erreurs).toEqual([]);
    expect(registre[0].historique).toEqual([{ date: LUNDI, texte: 'créé' }]);
  });

  test('passer au statut Clos par la modification ajoute la ligne « clos »', () => {
    const { elements: registre } = modifierElement(unRegistre(), 'ACT-1', { statut: 'clos' }, MARDI);

    expect(registre[0].statut).toBe('clos');
    expect(registre[0].historique.at(-1)).toEqual({ date: MARDI, texte: 'clos' });
  });

  test('un élément clos peut être rouvert en changeant son statut', () => {
    const fermes = modifierElement(unRegistre(), 'ACT-1', { statut: 'clos' }, MARDI).elements;
    const { elements: registre } = modifierElement(fermes, 'ACT-1', { statut: 'ouvert' }, MERCREDI);

    expect(registre[0].statut).toBe('ouvert');
    expect(registre[0].historique.at(-1)).toEqual({ date: MERCREDI, texte: 'statut Ouvert' });
  });

  test('modification invalide (intitulé vidé) : erreurs, et la liste est rendue telle quelle', () => {
    const depart = unRegistre();
    const resultat = modifierElement(depart, 'ACT-1', { intitule: '  ' }, MARDI);

    expect(resultat.erreurs).toEqual(['Champs obligatoires à remplir : Intitulé.']);
    expect(resultat.elements).toBe(depart);
  });

  test('id inconnu : « Élément introuvable. »', () => {
    const depart = unRegistre();
    const resultat = modifierElement(depart, 'ACT-9', { intitule: 'Autre' }, MARDI);

    expect(resultat.erreurs).toEqual(['Élément introuvable.']);
    expect(resultat.elements).toBe(depart);
  });

  test('seul l’élément visé change', () => {
    const depart = ajouterElement(unRegistre(), { type: 'risque', intitule: 'Retard' }, LUNDI).elements;
    const { elements: registre } = modifierElement(depart, 'RSK-1', { statut: 'en-cours' }, MARDI);

    expect(registre[0]).toBe(depart[0]);
    expect(registre[1].statut).toBe('en-cours');
  });
});

describe('clore', () => {
  test('l’élément passe à Clos avec la ligne « clos », et reste dans la liste', () => {
    const { elements: registre, erreurs } = clore(unRegistre(), 'ACT-1', MERCREDI);

    expect(erreurs).toEqual([]);
    expect(registre).toHaveLength(1);
    expect(registre[0].statut).toBe('clos');
    expect(registre[0].historique).toEqual([
      { date: LUNDI, texte: 'créé' },
      { date: MERCREDI, texte: 'clos' },
    ]);
  });

  test('un élément déjà clos ne change pas : pas de ligne « clos » en double', () => {
    const fermes = clore(unRegistre(), 'ACT-1', MARDI).elements;
    const { elements: registre, erreurs } = clore(fermes, 'ACT-1', MERCREDI);

    expect(erreurs).toEqual([]);
    expect(registre).toBe(fermes);
  });

  test('id inconnu : « Élément introuvable. »', () => {
    expect(clore(unRegistre(), 'ACT-9', MARDI).erreurs).toEqual(['Élément introuvable.']);
  });
});

describe('texteHistorique', () => {
  test('une ligne s’affiche « JJ/MM/AAAA : texte »', () => {
    expect(texteHistorique({ date: '2026-12-21', texte: 'créé' })).toBe('21/12/2026 : créé');
  });
});

describe('registres de tous les projets', () => {
  let registres;
  beforeEach(() => {
    registres = { p1: unRegistre(), p2: [] };
  });

  test('un projet sans registre enregistré a un registre vide', () => {
    expect(registreDuProjet(registres, 'inconnu')).toEqual([]);
    expect(registreDuProjet({}, 'constructor')).toEqual([]);
  });

  test('un projet retrouve son registre', () => {
    expect(registreDuProjet(registres, 'p1')).toBe(registres.p1);
  });

  test('remplacer le registre d’un projet ne touche ni aux autres projets ni à l’objet de départ', () => {
    const nouveau = remplacerRegistre(registres, 'p2', unRegistre());

    expect(nouveau.p2).toHaveLength(1);
    expect(nouveau.p1).toBe(registres.p1);
    expect(registres.p2).toEqual([]);
  });

  test('supprimer le registre d’un projet retire sa clé et garde les autres', () => {
    const nouveau = supprimerRegistre(registres, 'p1');

    expect(Object.keys(nouveau)).toEqual(['p2']);
    expect(Object.keys(registres)).toEqual(['p1', 'p2']);
  });
});

describe('filtrerElements', () => {
  // Registre d'exemple, dans l'ordre d'ajout.
  const registre = [
    { id: 'ACT-1', type: 'action', porteur: 'S. Roux', statut: 'ouvert' },
    { id: 'ACT-2', type: 'action', porteur: 'Alice Martin', statut: 'ouvert' },
    { id: 'RSK-1', type: 'risque', porteur: 'S. Roux', statut: 'en-cours' },
    { id: 'ACT-3', type: 'action', porteur: 'S. Roux', statut: 'clos' },
    { id: 'PB-1', type: 'probleme', porteur: '', statut: 'ouvert' },
    { id: 'DEC-1', type: 'decision', porteur: 'Alice Martin', statut: 'clos' },
  ];
  const ids = (elements) => elements.map((element) => element.id);

  test('sans filtre (« Tous » partout), tous les éléments sont gardés, dans l’ordre', () => {
    expect(ids(filtrerElements(registre))).toEqual(['ACT-1', 'ACT-2', 'RSK-1', 'ACT-3', 'PB-1', 'DEC-1']);
    expect(ids(filtrerElements(registre, { type: '', porteur: '', statut: '' }))).toHaveLength(6);
  });

  test('filtre par type', () => {
    expect(ids(filtrerElements(registre, { type: 'action' }))).toEqual(['ACT-1', 'ACT-2', 'ACT-3']);
  });

  test('filtre par porteur : un élément sans porteur n’apparaît pas', () => {
    expect(ids(filtrerElements(registre, { porteur: 'S. Roux' }))).toEqual(['ACT-1', 'RSK-1', 'ACT-3']);
  });

  test('filtre par statut', () => {
    expect(ids(filtrerElements(registre, { statut: 'clos' }))).toEqual(['ACT-3', 'DEC-1']);
  });

  test('deux filtres se combinent : les actions ouvertes', () => {
    expect(ids(filtrerElements(registre, { type: 'action', statut: 'ouvert' }))).toEqual(['ACT-1', 'ACT-2']);
  });

  test('trois filtres se combinent : les actions ouvertes de S. Roux', () => {
    expect(ids(filtrerElements(registre, { type: 'action', porteur: 'S. Roux', statut: 'ouvert' }))).toEqual(['ACT-1']);
  });

  test('aucun élément ne correspond : liste vide', () => {
    expect(filtrerElements(registre, { type: 'decision', statut: 'ouvert' })).toEqual([]);
  });

  test('le registre de départ n’est pas modifié', () => {
    const copie = structuredClone(registre);

    filtrerElements(registre, { type: 'risque' });

    expect(registre).toEqual(copie);
  });
});

describe('listePorteurs', () => {
  test('les porteurs présents, sans doublon ni porteur vide, par ordre alphabétique', () => {
    const registre = [
      { porteur: 'S. Roux' },
      { porteur: 'Élodie Blanc' },
      { porteur: '' },
      { porteur: 'Alice Martin' },
      { porteur: 'S. Roux' },
      { porteur: 'Eric Petit' },
    ];

    expect(listePorteurs(registre)).toEqual(['Alice Martin', 'Élodie Blanc', 'Eric Petit', 'S. Roux']);
  });

  test('registre vide : aucun porteur', () => {
    expect(listePorteurs([])).toEqual([]);
  });
});

describe('criticite', () => {
  // Un risque réduit à ce dont criticite a besoin.
  const risque = (probabilite, impact) => ({ type: 'risque', probabilite, impact });

  test('1 × 1 = 1 → Basse', () => {
    expect(criticite(risque(1, 1))).toBe('Basse');
  });

  // Seuils : Basse jusqu'à 7, Moyenne de 8 à 14, Haute à partir de 15.
  // Seuls des produits possibles de deux valeurs de 1 à 5 sont testés : 7, 11, 13 et 14 n'en sont pas.
  // Le passage Basse → Moyenne se joue donc entre 6 et 8, et Moyenne → Haute entre 12 et 15.
  test.each([
    [2, 3, 'Basse'],
    [2, 4, 'Moyenne'],
    [3, 4, 'Moyenne'],
    [3, 5, 'Haute'],
    [5, 5, 'Haute'],
  ])('%i × %i → %s', (probabilite, impact, attendu) => {
    expect(criticite(risque(probabilite, impact))).toBe(attendu);
  });

  test('risque saisi avant cette version, sans probabilité ni impact → Non évaluée', () => {
    expect(criticite({ type: 'risque' })).toBe('Non évaluée');
  });

  test.each(['action', 'probleme', 'decision'])('%s : pas de criticité', (type) => {
    expect(criticite({ type })).toBeNull();
  });
});
