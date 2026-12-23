import { beforeEach, describe, test, expect } from 'vitest';
import {
  ajouterElement,
  clore,
  criticite,
  filtrerElements,
  indicateursDuRegistre,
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
    const [element] = unRegistre({
      type: 'risque',
      intitule: '  Retard  ',
      porteur: '  Bruno  ',
      echeance: '',
      probabilite: '3',
      impact: '4',
    });

    expect(element).toMatchObject({ intitule: 'Retard', porteur: 'Bruno', echeance: null });
  });

  test('porteur et échéance sont facultatifs', () => {
    const { erreurs } = ajouterElement([], { type: 'decision', intitule: 'Choisir l’hébergeur' }, LUNDI);

    expect(erreurs).toEqual([]);
  });

  test('les ids se suivent par type : action, action, risque → ACT-1, ACT-2, RSK-1', () => {
    let registre = [];
    for (const type of ['action', 'action', 'risque']) {
      registre = ajouterElement(registre, { type, intitule: 'Élément', probabilite: '3', impact: '4' }, LUNDI).elements;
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
    const depart = ajouterElement(unRegistre(), { type: 'risque', intitule: 'Retard', probabilite: '3', impact: '4' }, LUNDI)
      .elements;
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

describe('probabilité et impact d’un risque', () => {
  // Ce que le formulaire transmet : des textes ('3'), un champ laissé vide valant ''.
  const risqueSaisi = { type: 'risque', intitule: 'Retard fournisseur', porteur: 'S. Roux', probabilite: '3', impact: '4' };
  const unRisque = () => ajouterElement([], risqueSaisi, LUNDI).elements;

  // Un risque enregistré avant cette version : ni probabilité ni impact.
  const ancienRisque = {
    id: 'RSK-1',
    type: 'risque',
    intitule: 'Retard fournisseur',
    porteur: '',
    echeance: null,
    statut: 'ouvert',
    source: 'saisie manuelle',
    historique: [{ date: LUNDI, texte: 'créé' }],
  };

  const MESSAGE_HORS_BORNES = (libelle) => `${libelle} invalide : entier de 1 à 5 attendu.`;

  describe('création', () => {
    test('« 3 » et « 4 » saisis → enregistrés comme les nombres 3 et 4', () => {
      const [risque] = unRisque();

      expect(risque).toMatchObject({ probabilite: 3, impact: 4 });
      expect(criticite(risque)).toBe('Moyenne');
    });

    test.each([
      ['laissées vides', { probabilite: '', impact: '' }, 'Probabilité, Impact'],
      ['absentes', { probabilite: undefined, impact: undefined }, 'Probabilité, Impact'],
      ['probabilité seule', { impact: '' }, 'Impact'],
      ['impact seul', { probabilite: '' }, 'Probabilité'],
    ])('%s → refusé, rien n’est ajouté', (_nom, changements, champs) => {
      const resultat = ajouterElement([], { ...risqueSaisi, ...changements }, LUNDI);

      expect(resultat.erreurs).toEqual([`Champs obligatoires à remplir : ${champs}.`]);
      expect(resultat.elements).toEqual([]);
    });

    test('les champs obligatoires manquants sont cités dans un seul message', () => {
      const { erreurs } = ajouterElement([], { type: 'risque', intitule: '' }, LUNDI);

      expect(erreurs).toEqual(['Champs obligatoires à remplir : Intitulé, Probabilité, Impact.']);
    });

    test.each(['0', '6', '-1', '2.5', 'abc'])('probabilité « %s » → refusée', (valeur) => {
      const resultat = ajouterElement([], { ...risqueSaisi, probabilite: valeur }, LUNDI);

      expect(resultat.erreurs).toEqual([MESSAGE_HORS_BORNES('Probabilité')]);
      expect(resultat.elements).toEqual([]);
    });

    test.each(['0', '6', '-1', '2.5', 'abc'])('impact « %s » → refusé', (valeur) => {
      const resultat = ajouterElement([], { ...risqueSaisi, impact: valeur }, LUNDI);

      expect(resultat.erreurs).toEqual([MESSAGE_HORS_BORNES('Impact')]);
    });

    test.each(['action', 'probleme', 'decision'])('%s : probabilité et impact transmis sont ignorés', (type) => {
      const { elements: registre, erreurs } = ajouterElement([], { ...risqueSaisi, type }, LUNDI);

      expect(erreurs).toEqual([]);
      expect(registre[0]).not.toHaveProperty('probabilite');
      expect(registre[0]).not.toHaveProperty('impact');
    });
  });

  describe('validerElement : contrôle d’un élément déjà enregistré', () => {
    test('un risque saisi avant cette version, sans probabilité ni impact, est valide', () => {
      expect(validerElement(ancienRisque)).toEqual([]);
    });

    test('un risque évalué est valide', () => {
      expect(validerElement({ ...ancienRisque, probabilite: 5, impact: 1 })).toEqual([]);
    });

    test.each([
      ['probabilité seule', { probabilite: 3 }],
      ['impact seul', { impact: 3 }],
    ])('%s → refusé : les deux, ou aucun', (_nom, changements) => {
      expect(validerElement({ ...ancienRisque, ...changements })).toEqual([
        'Probabilité et impact : renseigner les deux, ou aucun.',
      ]);
    });

    test.each([
      ['hors de 1 à 5', 7],
      ['texte au lieu d’un nombre', '3'],
      ['non entière', 2.5],
    ])('probabilité %s → refusée', (_nom, probabilite) => {
      expect(validerElement({ ...ancienRisque, probabilite, impact: 4 })).toEqual([MESSAGE_HORS_BORNES('Probabilité')]);
    });

    test.each(['action', 'probleme', 'decision'])('%s avec une probabilité et un impact → refusé', (type) => {
      expect(validerElement({ ...ancienRisque, type, probabilite: 3, impact: 4 })).toEqual([
        'Probabilité et impact : réservés aux risques.',
      ]);
    });
  });

  describe('modification', () => {
    test('probabilité changée → enregistrée en nombre, « probabilité modifiée » dans l’historique', () => {
      const { elements: registre, erreurs } = modifierElement(unRisque(), 'RSK-1', { probabilite: '5' }, MARDI);

      expect(erreurs).toEqual([]);
      expect(registre[0].probabilite).toBe(5);
      expect(registre[0].historique.at(-1)).toEqual({ date: MARDI, texte: 'probabilité modifiée' });
      expect(criticite(registre[0])).toBe('Haute');
    });

    test('impact changé → « impact modifié » dans l’historique', () => {
      const { elements: registre } = modifierElement(unRisque(), 'RSK-1', { impact: '1' }, MARDI);

      expect(registre[0].impact).toBe(1);
      expect(registre[0].historique.at(-1)).toEqual({ date: MARDI, texte: 'impact modifié' });
    });

    test('les mêmes valeurs ressaisies (« 3 » pour 3) ne changent rien', () => {
      const depart = unRisque();
      const resultat = modifierElement(depart, 'RSK-1', { probabilite: '3', impact: '4' }, MARDI);

      expect(resultat.elements).toBe(depart);
    });

    test('valeur hors de 1 à 5 → refusée, rien ne change', () => {
      const depart = unRisque();
      const resultat = modifierElement(depart, 'RSK-1', { impact: '6' }, MARDI);

      expect(resultat.erreurs).toEqual([MESSAGE_HORS_BORNES('Impact')]);
      expect(resultat.elements).toBe(depart);
    });

    test.each([
      ['la probabilité', { probabilite: '' }],
      ['l’impact', { impact: '' }],
      ['les deux', { probabilite: '', impact: '' }],
    ])('retirer %s d’un risque évalué → refusé, rien ne change', (_nom, changements) => {
      const depart = unRisque();
      const resultat = modifierElement(depart, 'RSK-1', changements, MARDI);

      expect(resultat.erreurs).toEqual(['Probabilité et impact : une évaluation ne peut pas être retirée.']);
      expect(resultat.elements).toBe(depart);
    });

    test('risque saisi avant cette version : modifiable sans être évalué', () => {
      const { elements: registre, erreurs } = modifierElement(
        [ancienRisque],
        'RSK-1',
        { intitule: 'Retard de livraison', probabilite: '', impact: '' },
        MARDI,
      );

      expect(erreurs).toEqual([]);
      expect(registre[0].intitule).toBe('Retard de livraison');
      expect(registre[0]).not.toHaveProperty('probabilite');
      expect(registre[0]).not.toHaveProperty('impact');
      expect(criticite(registre[0])).toBe('Non évaluée');
    });

    test('risque saisi avant cette version : clôturable sans être évalué', () => {
      const { elements: registre, erreurs } = clore([ancienRisque], 'RSK-1', MARDI);

      expect(erreurs).toEqual([]);
      expect(registre[0].statut).toBe('clos');
    });

    test('risque saisi avant cette version : on peut l’évaluer ensuite', () => {
      const { elements: registre } = modifierElement([ancienRisque], 'RSK-1', { probabilite: '2', impact: '4' }, MARDI);

      expect(registre[0]).toMatchObject({ probabilite: 2, impact: 4 });
      expect(registre[0].historique.slice(1)).toEqual([
        { date: MARDI, texte: 'probabilité modifiée' },
        { date: MARDI, texte: 'impact modifié' },
      ]);
      expect(criticite(registre[0])).toBe('Moyenne');
    });

    test('risque saisi avant cette version : l’évaluer à moitié → refusé', () => {
      const resultat = modifierElement([ancienRisque], 'RSK-1', { probabilite: '2', impact: '' }, MARDI);

      expect(resultat.erreurs).toEqual(['Probabilité et impact : renseigner les deux, ou aucun.']);
    });

    test('action : une probabilité transmise est ignorée', () => {
      const depart = unRegistre();
      const resultat = modifierElement(depart, 'ACT-1', { probabilite: '3', impact: '4' }, MARDI);

      expect(resultat.erreurs).toEqual([]);
      expect(resultat.elements).toBe(depart);
    });
  });
});

describe('indicateursDuRegistre', () => {
  // Date du jour fixée : le calcul la reçoit en paramètre, il ne lit jamais l'horloge.
  const AUJOURDHUI = MERCREDI; // 2026-12-23
  const HIER = MARDI;
  const DEMAIN = '2026-12-24';

  let numero = 0;
  const actionDue = (echeance, statut = 'ouvert') => ({ id: `ACT-${++numero}`, type: 'action', echeance, statut });
  const risque = (probabilite, impact, statut = 'ouvert') => ({
    id: `RSK-${++numero}`,
    type: 'risque',
    echeance: null,
    statut,
    probabilite,
    impact,
  });
  const compter = (...elements) => indicateursDuRegistre(elements, AUJOURDHUI);

  test('registre vide → 0 action en retard, 0 risque Haut', () => {
    expect(indicateursDuRegistre([], AUJOURDHUI)).toEqual({ actionsEnRetard: 0, risquesHauts: 0 });
  });

  describe('actions en retard', () => {
    test.each(['ouvert', 'en-cours'])('échéance d’hier, statut %s → en retard', (statut) => {
      expect(compter(actionDue(HIER, statut)).actionsEnRetard).toBe(1);
    });

    test('échéance du jour → pas en retard', () => {
      expect(compter(actionDue(AUJOURDHUI)).actionsEnRetard).toBe(0);
    });

    test('échéance de demain → pas en retard', () => {
      expect(compter(actionDue(DEMAIN)).actionsEnRetard).toBe(0);
    });

    test('sans échéance → jamais en retard', () => {
      expect(compter(actionDue(null)).actionsEnRetard).toBe(0);
    });

    test('close avec une échéance passée → pas en retard', () => {
      expect(compter(actionDue(HIER, 'clos')).actionsEnRetard).toBe(0);
    });

    test('un problème avec une échéance passée n’est pas compté : seules les actions le sont', () => {
      expect(compter({ id: 'PB-1', type: 'probleme', echeance: HIER, statut: 'ouvert' }).actionsEnRetard).toBe(0);
    });
  });

  describe('risques Hauts', () => {
    test.each(['ouvert', 'en-cours'])('risque Haut (3 × 5), statut %s → compté', (statut) => {
      expect(compter(risque(3, 5, statut)).risquesHauts).toBe(1);
    });

    test('risque Haut clos → pas compté', () => {
      expect(compter(risque(5, 5, 'clos')).risquesHauts).toBe(0);
    });

    test('risque Moyen (3 × 4 = 12) → pas compté', () => {
      expect(compter(risque(3, 4)).risquesHauts).toBe(0);
    });

    test('risque « Non évaluée » → pas compté', () => {
      expect(compter({ id: 'RSK-9', type: 'risque', echeance: null, statut: 'ouvert' }).risquesHauts).toBe(0);
    });
  });

  test('registre complet : chaque élément est compté une fois, au bon endroit', () => {
    const resultat = compter(
      actionDue(HIER),
      actionDue('2026-11-30', 'en-cours'),
      actionDue(AUJOURDHUI),
      actionDue(HIER, 'clos'),
      risque(3, 5),
      risque(4, 4, 'clos'),
      risque(2, 2),
    );

    expect(resultat).toEqual({ actionsEnRetard: 2, risquesHauts: 1 });
  });
});
