// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { creerRegistreRaid } from '../src/registre-raid.js';

const action = {
  id: 'ACT-1',
  type: 'action',
  intitule: 'Valider le budget',
  porteur: 'Alice Martin',
  echeance: '2027-01-15',
  statut: 'en-cours',
  source: 'saisie manuelle',
  historique: [
    { date: '2026-12-21', texte: 'créé' },
    { date: '2026-12-22', texte: 'statut En cours' },
  ],
};
const risqueClos = {
  id: 'RSK-1',
  type: 'risque',
  intitule: 'Retard fournisseur',
  porteur: '',
  echeance: null,
  statut: 'clos',
  source: 'saisie manuelle',
  historique: [
    { date: '2026-12-21', texte: 'créé' },
    { date: '2026-12-23', texte: 'clos' },
  ],
};

let panneau;
let onValider;
let onClore;

beforeEach(() => {
  document.body.innerHTML = '';
  onValider = vi.fn();
  onClore = vi.fn();
  panneau = creerRegistreRaid({ onValider, onClore });
  document.body.append(panneau.element);
});

afterEach(() => {
  vi.restoreAllMocks();
});

const champ = (nom) => document.getElementById(`raid-${nom}`);
const texte = (selecteur, racine = document) => racine.querySelector(selecteur)?.textContent;
const textes = (selecteur, racine = document) => [...racine.querySelectorAll(selecteur)].map((el) => el.textContent);
// Réf., type et statut d'une ligne, réunis pour les comparer d'un coup.
const enteteElement = (el) => ['id', 'type', 'statut'].map((nom) => el.querySelector(`.element-raid-${nom}`).textContent).join(' · ');
const elementsAffiches = () => [...document.querySelectorAll('.element-raid')];
const boutonValider = () => document.querySelector('.bouton-valider-raid');
const boutonAnnuler = () => document.querySelector('.bouton-annuler-raid');

function remplir(valeurs) {
  for (const [nom, valeur] of Object.entries(valeurs)) champ(nom).value = valeur;
}

describe('registre vide', () => {
  test('message « Aucun élément dans le registre » et formulaire d’ajout', () => {
    panneau.ouvrir([]);

    expect(texte('.registre-titre')).toBe('Registre RAID');
    expect(texte('.registre-vide')).toBe('Aucun élément dans le registre');
    expect(document.querySelector('.liste-raid')).toBeNull();
    expect(texte('.formulaire-raid-titre')).toBe('Nouvel élément');
    expect(boutonValider().textContent).toBe('Ajouter');
    expect(boutonAnnuler().hidden).toBe(true);
  });

  test('chaque champ a une étiquette, les obligatoires sont marqués d’un *', () => {
    panneau.ouvrir([]);
    const etiquettes = [...document.querySelectorAll('.champ-raid label')].map((l) => [l.htmlFor, l.textContent]);

    expect(etiquettes).toEqual([
      ['raid-type', 'Type *'],
      ['raid-intitule', 'Intitulé *'],
      ['raid-porteur', 'Porteur'],
      ['raid-echeance', 'Échéance'],
      ['raid-probabilite', 'Probabilité *'],
      ['raid-impact', 'Impact *'],
      ['raid-statut', 'Statut'],
    ]);
  });

  test('le type est à choisir parmi les quatre ; aucun n’est choisi d’avance', () => {
    panneau.ouvrir([]);

    expect(textes('#raid-type option')).toEqual(['Choisir un type', 'Action', 'Risque', 'Problème', 'Décision']);
    expect(champ('type').value).toBe('');
  });

  test('en ajout, le statut est caché : un élément est toujours créé Ouvert', () => {
    panneau.ouvrir([]);

    expect(champ('statut').closest('.champ-raid').hidden).toBe(true);
  });
});

describe('ajout', () => {
  test('« Ajouter » transmet la saisie à l’application, sans id d’élément', () => {
    panneau.ouvrir([]);
    remplir({ type: 'risque', intitule: 'Retard fournisseur', porteur: 'Bruno Petit', echeance: '2027-02-01' });

    boutonValider().click();

    expect(onValider).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'risque', intitule: 'Retard fournisseur', porteur: 'Bruno Petit', echeance: '2027-02-01' }),
      null,
    );
  });

  test('une échéance laissée vide est transmise comme null', () => {
    panneau.ouvrir([]);
    remplir({ type: 'action', intitule: 'Relancer' });

    boutonValider().click();

    expect(onValider.mock.calls[0][0].echeance).toBeNull();
  });

  test('les erreurs s’affichent et la saisie reste dans le formulaire', () => {
    panneau.ouvrir([]);
    remplir({ type: 'action', porteur: 'Alice Martin' });

    panneau.afficherErreurs(['Champs obligatoires à remplir : Intitulé.']);

    expect(textes('.erreurs-raid p')).toEqual(['Champs obligatoires à remplir : Intitulé.']);
    expect(champ('porteur').value).toBe('Alice Martin');
  });

  test('après un ajout réussi, l’application remet le formulaire à zéro', () => {
    panneau.ouvrir([]);
    remplir({ type: 'action', intitule: 'Relancer' });
    panneau.afficherErreurs(['Une erreur']);

    panneau.passerEnAjout();

    expect(champ('type').value).toBe('');
    expect(champ('intitule').value).toBe('');
    expect(textes('.erreurs-raid p')).toEqual([]);
  });
});

describe('liste des éléments', () => {
  test('chaque élément montre id, type, statut, intitulé, porteur, échéance JJ/MM/AAAA et source', () => {
    panneau.ouvrir([action]);
    const [carte] = elementsAffiches();

    expect(document.querySelector('.registre-vide')).toBeNull();
    expect(enteteElement(carte)).toBe('ACT-1 · Action · En cours');
    expect(texte('.element-raid-intitule', carte)).toBe('Valider le budget');
    expect(texte('.element-raid-porteur', carte)).toBe('Alice Martin');
    expect(texte('.element-raid-echeance', carte)).toBe('15/01/2027');
    expect(texte('.element-raid-source', carte)).toBe('Source : saisie manuelle');
  });

  test('l’historique est affiché, une ligne datée JJ/MM/AAAA par événement', () => {
    panneau.ouvrir([risqueClos]);

    expect(textes('.element-raid-historique li')).toEqual(['21/12/2026 : créé', '23/12/2026 : clos']);
  });

  test('sans porteur ni échéance, les cases affichent « — »', () => {
    panneau.ouvrir([risqueClos]);

    expect(texte('.element-raid-porteur')).toBe('—');
    expect(texte('.element-raid-echeance')).toBe('—');
  });

  test('les éléments sont affichés dans l’ordre du registre, clos compris', () => {
    panneau.ouvrir([action, risqueClos]);

    expect(elementsAffiches().map(enteteElement)).toEqual([
      'ACT-1 · Action · En cours',
      'RSK-1 · Risque · Clos',
    ]);
  });

  test('la liste se met à jour sans toucher à la saisie en cours', () => {
    panneau.ouvrir([]);
    remplir({ intitule: 'En cours de saisie' });

    panneau.afficherElements([action]);

    expect(elementsAffiches()).toHaveLength(1);
    expect(champ('intitule').value).toBe('En cours de saisie');
  });

  test('du HTML saisi s’affiche comme du texte, jamais interprété', () => {
    const piege = '<img src=x onerror="alert(1)">';
    panneau.ouvrir([{ ...action, intitule: piege, porteur: piege }]);

    expect(document.querySelector('.element-raid img')).toBeNull();
    expect(texte('.element-raid-intitule')).toBe(piege);
    expect(texte('.element-raid-porteur')).toBe(piege);
  });
});

describe('boutons d’un élément', () => {
  test('« Clore » prévient l’application avec l’élément visé', () => {
    panneau.ouvrir([action]);

    document.querySelector('.bouton-clore[aria-label="Clore ACT-1"]').click();

    expect(onClore).toHaveBeenCalledWith(action);
  });

  test('un élément clos n’a plus de bouton « Clore »', () => {
    panneau.ouvrir([risqueClos]);

    expect(document.querySelector('.bouton-clore')).toBeNull();
  });

  test('aucun bouton de suppression sur un élément', () => {
    panneau.ouvrir([action, risqueClos]);
    const libelles = textes('.element-raid button');

    expect(libelles.length).toBeGreaterThan(0);
    expect(libelles.some((libelle) => /supprimer/i.test(libelle))).toBe(false);
  });
});

describe('modification', () => {
  function modifierAction() {
    panneau.ouvrir([action]);
    document.querySelector('.bouton-modifier-element[aria-label="Modifier ACT-1"]').click();
  }

  test('« Modifier » remplit le formulaire, grise le type, montre le statut et place le curseur', () => {
    modifierAction();

    expect(texte('.formulaire-raid-titre')).toBe('Modifier ACT-1');
    expect(champ('type').value).toBe('action');
    expect(champ('type').disabled).toBe(true);
    expect(champ('intitule').value).toBe('Valider le budget');
    expect(champ('porteur').value).toBe('Alice Martin');
    expect(champ('echeance').value).toBe('2027-01-15');
    expect(champ('statut').value).toBe('en-cours');
    expect(champ('statut').closest('.champ-raid').hidden).toBe(false);
    expect(boutonValider().textContent).toBe('Enregistrer les modifications');
    expect(boutonAnnuler().hidden).toBe(false);
    expect(document.activeElement).toBe(champ('intitule'));
  });

  test('le statut propose Ouvert, En cours et Clos', () => {
    modifierAction();

    expect(textes('#raid-statut option')).toEqual(['Ouvert', 'En cours', 'Clos']);
  });

  test('« Enregistrer » transmet les changements avec l’id de l’élément', () => {
    modifierAction();
    remplir({ intitule: 'Valider le budget 2027', statut: 'clos' });

    boutonValider().click();

    expect(onValider).toHaveBeenCalledWith(
      expect.objectContaining({ intitule: 'Valider le budget 2027', statut: 'clos' }),
      'ACT-1',
    );
  });

  test('« Annuler » revient en ajout avec un formulaire vide', () => {
    modifierAction();

    boutonAnnuler().click();

    expect(texte('.formulaire-raid-titre')).toBe('Nouvel élément');
    expect(champ('intitule').value).toBe('');
    expect(champ('type').disabled).toBe(false);
    expect(champ('statut').closest('.champ-raid').hidden).toBe(true);
  });

  test('rouvrir le panneau (pour un autre projet) revient en ajout', () => {
    modifierAction();

    panneau.ouvrir([]);

    expect(texte('.formulaire-raid-titre')).toBe('Nouvel élément');
    expect(champ('intitule').value).toBe('');
  });
});

describe('filtres du registre', () => {
  // Fabrique un élément complet à partir de ce qui compte pour les filtres.
  function un(id, type, porteur, statut) {
    return { id, type, intitule: `Intitulé ${id}`, porteur, echeance: null, statut, source: 'saisie manuelle', historique: [] };
  }
  const registre = [
    un('ACT-1', 'action', 'S. Roux', 'ouvert'),
    un('ACT-2', 'action', 'Alice Martin', 'ouvert'),
    un('RSK-1', 'risque', 'S. Roux', 'en-cours'),
    un('ACT-3', 'action', 'S. Roux', 'clos'),
    un('PB-1', 'probleme', '', 'ouvert'),
  ];

  const filtre = (nom) => document.getElementById(`raid-filtre-${nom}`);
  const idsAffiches = () => elementsAffiches().map((carte) => texte('.element-raid-id', carte));
  const boutonReinitialiser = () => document.querySelector('.bouton-reinitialiser-raid');

  function choisir(nom, valeur) {
    filtre(nom).value = valeur;
    filtre(nom).dispatchEvent(new Event('change'));
  }

  test('trois filtres, chacun avec son étiquette, tous sur « Tous » au départ', () => {
    panneau.ouvrir(registre);
    const etiquettes = [...document.querySelectorAll('.filtre-raid label')].map((l) => [l.htmlFor, l.textContent]);

    expect(etiquettes).toEqual([
      ['raid-filtre-type', 'Type'],
      ['raid-filtre-porteur', 'Porteur'],
      ['raid-filtre-statut', 'Statut'],
    ]);
    expect([filtre('type').value, filtre('porteur').value, filtre('statut').value]).toEqual(['', '', '']);
    expect(idsAffiches()).toEqual(['ACT-1', 'ACT-2', 'RSK-1', 'ACT-3', 'PB-1']);
  });

  test('filtre par type : Tous, Action, Risque, Problème, Décision', () => {
    panneau.ouvrir(registre);
    expect(textes('#raid-filtre-type option')).toEqual(['Tous', 'Action', 'Risque', 'Problème', 'Décision']);

    choisir('type', 'risque');

    expect(idsAffiches()).toEqual(['RSK-1']);
  });

  test('filtre par porteur : Tous puis les porteurs présents, sans doublon, par ordre alphabétique', () => {
    panneau.ouvrir(registre);
    expect(textes('#raid-filtre-porteur option')).toEqual(['Tous', 'Alice Martin', 'S. Roux']);

    choisir('porteur', 'S. Roux');

    expect(idsAffiches()).toEqual(['ACT-1', 'RSK-1', 'ACT-3']);
  });

  test('filtre par statut : Tous, Ouvert, En cours, Clos', () => {
    panneau.ouvrir(registre);
    expect(textes('#raid-filtre-statut option')).toEqual(['Tous', 'Ouvert', 'En cours', 'Clos']);

    choisir('statut', 'ouvert');

    expect(idsAffiches()).toEqual(['ACT-1', 'ACT-2', 'PB-1']);
  });

  test('les filtres se combinent : les actions ouvertes de S. Roux', () => {
    panneau.ouvrir(registre);

    choisir('type', 'action');
    choisir('statut', 'ouvert');
    expect(idsAffiches()).toEqual(['ACT-1', 'ACT-2']);

    choisir('porteur', 'S. Roux');
    expect(idsAffiches()).toEqual(['ACT-1']);
  });

  test('aucun élément ne correspond : un message distinct de celui du registre vide', () => {
    panneau.ouvrir(registre);

    choisir('type', 'decision');

    expect(elementsAffiches()).toEqual([]);
    expect(texte('.registre-vide')).toBe('Aucun élément ne correspond aux filtres');
  });

  test('registre vide : le message habituel, même avec un filtre choisi', () => {
    panneau.ouvrir([]);

    choisir('type', 'action');

    expect(texte('.registre-vide')).toBe('Aucun élément dans le registre');
  });

  test('« Réinitialiser les filtres » remet les trois filtres à « Tous »', () => {
    panneau.ouvrir(registre);
    choisir('type', 'action');
    choisir('porteur', 'S. Roux');
    choisir('statut', 'clos');

    boutonReinitialiser().click();

    expect(boutonReinitialiser().textContent).toBe('Réinitialiser les filtres');
    expect([filtre('type').value, filtre('porteur').value, filtre('statut').value]).toEqual(['', '', '']);
    expect(idsAffiches()).toHaveLength(5);
  });

  test('le porteur choisi n’existe plus (porteur modifié) : le filtre revient à « Tous »', () => {
    panneau.ouvrir(registre);
    choisir('porteur', 'Alice Martin');

    panneau.afficherElements(registre.map((el) => (el.id === 'ACT-2' ? { ...el, porteur: 'Bruno Petit' } : el)));

    expect(filtre('porteur').value).toBe('');
    // La liste montre bien « Tous », et pas une case vide (aucune option choisie).
    expect(filtre('porteur').selectedOptions[0]?.textContent).toBe('Tous');
    expect(textes('#raid-filtre-porteur option')).toEqual(['Tous', 'Bruno Petit', 'S. Roux']);
    expect(idsAffiches()).toHaveLength(5);
  });

  test('le porteur choisi existe toujours : le filtre est gardé après une mise à jour de la liste', () => {
    panneau.ouvrir(registre);
    choisir('porteur', 'S. Roux');

    panneau.afficherElements([...registre, un('DEC-1', 'decision', 'Bruno Petit', 'ouvert')]);

    expect(filtre('porteur').value).toBe('S. Roux');
    expect(textes('#raid-filtre-porteur option')).toEqual(['Tous', 'Alice Martin', 'Bruno Petit', 'S. Roux']);
  });

  test('un élément ajouté pendant un filtre n’apparaît que s’il correspond', () => {
    panneau.ouvrir(registre);
    choisir('type', 'risque');

    panneau.afficherElements([...registre, un('ACT-4', 'action', '', 'ouvert'), un('RSK-2', 'risque', '', 'ouvert')]);

    expect(idsAffiches()).toEqual(['RSK-1', 'RSK-2']);
  });

  test('changer un filtre ne touche pas à la saisie en cours ni n’appelle l’application', () => {
    panneau.ouvrir(registre);
    remplir({ intitule: 'En cours de saisie' });

    choisir('statut', 'clos');

    expect(champ('intitule').value).toBe('En cours de saisie');
    expect(onValider).not.toHaveBeenCalled();
  });

  test('rouvrir le panneau (pour un autre projet) remet les filtres à « Tous »', () => {
    panneau.ouvrir(registre);
    choisir('type', 'action');
    choisir('porteur', 'S. Roux');

    panneau.ouvrir([un('ACT-1', 'action', 'Bruno Petit', 'ouvert')]);

    expect([filtre('type').value, filtre('porteur').value, filtre('statut').value]).toEqual(['', '', '']);
    expect(idsAffiches()).toEqual(['ACT-1']);
  });
});

describe('probabilité et impact', () => {
  const risqueEvalue = { ...risqueClos, id: 'RSK-2', statut: 'ouvert', probabilite: 3, impact: 4 };
  const ligneDe = (nom) => champ(nom).closest('.champ-raid');
  const champsVisibles = () => [ligneDe('probabilite').hidden, ligneDe('impact').hidden].map((cache) => !cache);

  // « change » : ce que le navigateur déclenche quand l'utilisateur choisit un type.
  function choisirType(type) {
    champ('type').value = type;
    champ('type').dispatchEvent(new Event('change'));
  }

  function modifier(el) {
    panneau.ouvrir([el]);
    document.querySelector(`.bouton-modifier-element[aria-label="Modifier ${el.id}"]`).click();
  }

  test('en ajout, les deux champs n’apparaissent qu’une fois le type Risque choisi', () => {
    panneau.ouvrir([]);
    expect(champsVisibles()).toEqual([false, false]);

    choisirType('risque');
    expect(champsVisibles()).toEqual([true, true]);

    choisirType('action');
    expect(champsVisibles()).toEqual([false, false]);
  });

  test('chaque champ propose « — » puis 1 à 5', () => {
    panneau.ouvrir([]);

    expect(textes('#raid-probabilite option')).toEqual(['—', '1', '2', '3', '4', '5']);
    expect(textes('#raid-impact option')).toEqual(['—', '1', '2', '3', '4', '5']);
  });

  test('« Ajouter » transmet la probabilité et l’impact choisis', () => {
    panneau.ouvrir([]);
    choisirType('risque');
    remplir({ intitule: 'Retard fournisseur', probabilite: '3', impact: '5' });

    boutonValider().click();

    expect(onValider).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'risque', probabilite: '3', impact: '5' }),
      null,
    );
  });

  test('un risque évalué affiche sa probabilité, son impact et le libellé de sa criticité', () => {
    panneau.ouvrir([risqueEvalue]);

    expect(texte('.element-raid-criticite .etiquette')).toBe('Moyenne');
    expect(texte('.element-raid-evaluation')).toBe('Probabilité 3 · Impact 4');
  });

  test('un risque saisi avant cette version affiche la criticité « Non évaluée »', () => {
    panneau.ouvrir([risqueClos]);

    expect(texte('.element-raid-criticite')).toBe('Non évaluée');
  });

  test('une action n’affiche ni probabilité, ni impact, ni criticité', () => {
    panneau.ouvrir([action]);

    expect(texte('.element-raid-criticite')).toBe('—');
  });

  test('« Modifier » un risque évalué montre les deux champs remplis', () => {
    modifier(risqueEvalue);

    expect(champsVisibles()).toEqual([true, true]);
    expect([champ('probabilite').value, champ('impact').value]).toEqual(['3', '4']);
  });

  test('« Modifier » un risque non évalué montre les deux champs sur « — »', () => {
    modifier(risqueClos);

    expect(champsVisibles()).toEqual([true, true]);
    expect([champ('probabilite').value, champ('impact').value]).toEqual(['', '']);
  });

  test('« Modifier » une action cache les deux champs', () => {
    modifier(action);

    expect(champsVisibles()).toEqual([false, false]);
  });

  test('« Annuler » après la modification d’un risque vide et cache les deux champs', () => {
    modifier(risqueEvalue);

    boutonAnnuler().click();

    expect(champsVisibles()).toEqual([false, false]);
    expect([champ('probabilite').value, champ('impact').value]).toEqual(['', '']);
  });
});
