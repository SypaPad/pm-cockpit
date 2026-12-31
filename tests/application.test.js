// @vitest-environment jsdom
// Tests « comme un utilisateur » : on remplit les champs, on clique, et on regarde la page et le stockage.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { demarrerApplication } from '../src/application.js';

const CLE = 'pm-cockpit.projets';

function ouvrirLaPage() {
  document.body.innerHTML = '<main id="app"></main>';
  demarrerApplication(document.getElementById('app'));
}

const champ = (nom) => document.getElementById(`champ-${nom}`);
const boutonValider = () => document.querySelector('.bouton-valider');
const boutonAnnuler = () => document.querySelector('.bouton-annuler');
const erreurs = () => [...document.querySelectorAll('.erreurs p')].map((p) => p.textContent);
const titresAffiches = () => [...document.querySelectorAll('.projet-titre')].map((t) => t.textContent);
const stockes = () => JSON.parse(localStorage.getItem(CLE));

function remplir(valeurs) {
  for (const [nom, valeur] of Object.entries(valeurs)) champ(nom).value = valeur;
}

function ajouter(valeurs) {
  remplir(valeurs);
  boutonValider().click();
}

function cliquerModifier(titre) {
  document.querySelector(`.bouton-modifier[aria-label="Modifier ${titre}"]`).click();
}

function cliquerSupprimer(titre) {
  document.querySelector(`.bouton-supprimer[aria-label="Supprimer ${titre}"]`).click();
}

// Remplace la boîte de confirmation du navigateur : on décide d'avance si l'on clique OK (true) ou Annuler (false).
function repondreALaConfirmation(reponse) {
  return vi.spyOn(window, 'confirm').mockReturnValue(reponse);
}

const crm = { titre: 'Migration CRM', pm: 'Alice Martin', debut: '2026-12-01', fin: '2027-03-31', meteo: 'vert' };

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-19T10:00:00+01:00'));
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('formulaire au départ', () => {
  test('mode ajout : champs vides, début à la date du jour, météo verte', () => {
    ouvrirLaPage();

    expect(champ('titre').value).toBe('');
    expect(champ('pm').value).toBe('');
    expect(champ('debut').value).toBe('2026-12-19');
    expect(champ('debut').disabled).toBe(false);
    expect(champ('fin').value).toBe('');
    expect(champ('meteo').value).toBe('vert');
    expect(boutonValider().textContent).toBe('Ajouter');
    expect(boutonAnnuler().hidden).toBe(true);
  });

  test('chaque champ a une étiquette, les obligatoires sont marqués d’un *', () => {
    ouvrirLaPage();
    const etiquettes = [...document.querySelectorAll('.champ label')].map((l) => [l.htmlFor, l.textContent]);

    expect(etiquettes).toEqual([
      ['champ-titre', 'Titre *'],
      ['champ-pm', 'Nom du PM *'],
      ['champ-debut', 'Date de début *'],
      ['champ-fin', 'Date de fin'],
      ['champ-meteo', 'Météo'],
    ]);
  });
});

describe('ajout', () => {
  test('un projet valide apparaît, est enregistré, et le formulaire revient aux valeurs par défaut', () => {
    ouvrirLaPage();

    ajouter(crm);

    expect(titresAffiches()).toEqual(['Migration CRM']);
    expect(stockes()).toEqual([{ id: expect.any(String), ...crm }]);
    expect(champ('titre').value).toBe('');
    expect(champ('debut').value).toBe('2026-12-19');
    expect(champ('meteo').value).toBe('vert');
    expect(erreurs()).toEqual([]);
  });

  test('la date de début proposée peut être changée avant l’ajout', () => {
    ouvrirLaPage();

    ajouter({ titre: 'Audit', pm: 'Chloé Durand', debut: '2027-01-05' });

    expect(stockes()[0].debut).toBe('2027-01-05');
  });

  test('champs obligatoires vides : message, rien d’enregistré, la saisie reste dans le formulaire', () => {
    ouvrirLaPage();

    ajouter({ titre: '  ', pm: 'Alice Martin', debut: '' });

    expect(erreurs()).toEqual(['Champs obligatoires à remplir : Titre, Date de début.']);
    expect(localStorage.getItem(CLE)).toBeNull();
    expect(titresAffiches()).toEqual([]);
    expect(champ('pm').value).toBe('Alice Martin');
  });

  test('date de fin avant le début : message et rien d’enregistré', () => {
    ouvrirLaPage();

    ajouter({ ...crm, fin: '2026-11-30' });

    expect(erreurs()).toEqual(['La date de fin doit être postérieure ou égale à la date de début.']);
    expect(localStorage.getItem(CLE)).toBeNull();
  });

  test('un message d’erreur disparaît au prochain ajout réussi', () => {
    ouvrirLaPage();
    ajouter({ ...crm, titre: '' });

    ajouter(crm);

    expect(erreurs()).toEqual([]);
  });
});

describe('modification', () => {
  test('« Modifier » remplit le formulaire, grise la date de début et place le curseur dans le titre', () => {
    ouvrirLaPage();
    ajouter(crm);

    cliquerModifier('Migration CRM');

    expect(champ('titre').value).toBe('Migration CRM');
    expect(champ('pm').value).toBe('Alice Martin');
    expect(champ('debut').value).toBe('2026-12-01');
    expect(champ('debut').disabled).toBe(true);
    expect(champ('fin').value).toBe('2027-03-31');
    expect(boutonValider().textContent).toBe('Enregistrer les modifications');
    expect(boutonAnnuler().hidden).toBe(false);
    expect(document.activeElement).toBe(champ('titre'));
  });

  test('les changements sont affichés et enregistrés, puis le formulaire revient en mode ajout', () => {
    ouvrirLaPage();
    ajouter(crm);
    const id = stockes()[0].id;

    cliquerModifier('Migration CRM');
    remplir({ titre: 'Migration CRM v2', pm: 'Bruno Petit', fin: '', meteo: 'rouge' });
    boutonValider().click();

    expect(titresAffiches()).toEqual(['Migration CRM v2']);
    expect(document.querySelector('.meteo').textContent).toBe('Rouge');
    expect(stockes()).toEqual([
      { id, titre: 'Migration CRM v2', pm: 'Bruno Petit', debut: '2026-12-01', fin: null, meteo: 'rouge' },
    ]);
    expect(boutonValider().textContent).toBe('Ajouter');
    expect(champ('debut').disabled).toBe(false);
  });

  test('même en réactivant le champ (par la console), la date de début ne change pas', () => {
    ouvrirLaPage();
    ajouter(crm);

    cliquerModifier('Migration CRM');
    champ('debut').disabled = false;
    remplir({ debut: '2030-01-01' });
    boutonValider().click();

    expect(stockes()[0].debut).toBe('2026-12-01');
  });

  test('titre vidé : message, rien ne change et on reste en modification', () => {
    ouvrirLaPage();
    ajouter(crm);
    const avant = stockes();

    cliquerModifier('Migration CRM');
    remplir({ titre: '' });
    boutonValider().click();

    expect(erreurs()).toEqual(['Champs obligatoires à remplir : Titre.']);
    expect(stockes()).toEqual(avant);
    expect(titresAffiches()).toEqual(['Migration CRM']);
    expect(boutonValider().textContent).toBe('Enregistrer les modifications');
  });

  test('« Annuler » revient en mode ajout sans rien changer', () => {
    ouvrirLaPage();
    ajouter(crm);
    const avant = stockes();

    cliquerModifier('Migration CRM');
    remplir({ titre: 'Titre abandonné' });
    boutonAnnuler().click();

    expect(stockes()).toEqual(avant);
    expect(titresAffiches()).toEqual(['Migration CRM']);
    expect(champ('titre').value).toBe('');
    expect(champ('debut').value).toBe('2026-12-19');
    expect(boutonValider().textContent).toBe('Ajouter');
  });

  test('« Modifier » sur une autre carte pendant une modification passe à cet autre projet', () => {
    ouvrirLaPage();
    ajouter(crm);
    ajouter({ titre: 'Refonte intranet', pm: 'Bruno Petit', debut: '2026-10-15' });

    cliquerModifier('Migration CRM');
    remplir({ titre: 'Changement non enregistré' });
    cliquerModifier('Refonte intranet');
    remplir({ meteo: 'orange' });
    boutonValider().click();

    // À l'écran, le tri par météo fait remonter le projet orange ; le stockage garde l'ordre d'ajout.
    expect(titresAffiches()).toEqual(['Refonte intranet', 'Migration CRM']);
    expect(stockes().map((p) => p.meteo)).toEqual(['vert', 'orange']);
  });
});

describe('suppression', () => {
  const intranet = { titre: 'Refonte intranet', pm: 'Bruno Petit', debut: '2026-10-15' };

  test('confirmation refusée : le projet reste, à l’écran et dans le stockage', () => {
    ouvrirLaPage();
    ajouter(crm);
    const avant = stockes();
    const confirmation = repondreALaConfirmation(false);

    cliquerSupprimer('Migration CRM');

    expect(confirmation).toHaveBeenCalledWith('Supprimer le projet « Migration CRM », son registre RAID et ses comptes rendus ?');
    expect(titresAffiches()).toEqual(['Migration CRM']);
    expect(stockes()).toEqual(avant);
  });

  test('confirmation acceptée : seul ce projet disparaît, à l’écran et dans le stockage', () => {
    ouvrirLaPage();
    ajouter(crm);
    ajouter(intranet);
    repondreALaConfirmation(true);

    cliquerSupprimer('Migration CRM');

    expect(titresAffiches()).toEqual(['Refonte intranet']);
    expect(stockes().map((p) => p.titre)).toEqual(['Refonte intranet']);
  });

  test('après la suppression du dernier projet, l’état vide s’affiche', () => {
    ouvrirLaPage();
    ajouter(crm);
    repondreALaConfirmation(true);

    cliquerSupprimer('Migration CRM');

    expect(document.querySelector('.etat-vide').textContent).toBe('Pas de projet dans le portefeuille actuellement');
    expect(stockes()).toEqual([]);
  });

  test('une suppression est toujours effective après un rechargement', () => {
    ouvrirLaPage();
    ajouter(crm);
    ajouter(intranet);
    repondreALaConfirmation(true);
    cliquerSupprimer('Refonte intranet');

    ouvrirLaPage();

    expect(titresAffiches()).toEqual(['Migration CRM']);
  });

  test('supprimer le projet en cours de modification remet le formulaire en mode ajout', () => {
    ouvrirLaPage();
    ajouter(crm);
    cliquerModifier('Migration CRM');
    repondreALaConfirmation(true);

    cliquerSupprimer('Migration CRM');

    expect(boutonValider().textContent).toBe('Ajouter');
    expect(champ('titre').value).toBe('');
    expect(champ('debut').disabled).toBe(false);
  });

  test('supprimer un autre projet pendant une modification ne l’interrompt pas', () => {
    ouvrirLaPage();
    ajouter(crm);
    ajouter(intranet);
    cliquerModifier('Migration CRM');
    remplir({ meteo: 'rouge' });
    repondreALaConfirmation(true);

    cliquerSupprimer('Refonte intranet');
    boutonValider().click();

    expect(titresAffiches()).toEqual(['Migration CRM']);
    expect(stockes()[0].meteo).toBe('rouge');
  });

  test('stockage bloqué : message, et le projet reste affiché', () => {
    ouvrirLaPage();
    ajouter(crm);
    repondreALaConfirmation(true);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Stockage bloqué', 'SecurityError');
    });

    cliquerSupprimer('Migration CRM');

    expect(erreurs()).toEqual([
      "Impossible d'enregistrer dans ce navigateur (stockage plein ou bloqué). Les modifications n'ont pas été appliquées.",
    ]);
    expect(titresAffiches()).toEqual(['Migration CRM']);
  });
});

describe('rechargement et stockage', () => {
  test('un projet ajouté est toujours là après un rechargement de la page', () => {
    ouvrirLaPage();
    ajouter(crm);

    ouvrirLaPage();

    expect(titresAffiches()).toEqual(['Migration CRM']);
  });

  test('stockage plein ou bloqué : message, et la liste affichée ne change pas', () => {
    ouvrirLaPage();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Stockage plein', 'QuotaExceededError');
    });

    ajouter(crm);

    expect(erreurs()).toEqual([
      "Impossible d'enregistrer dans ce navigateur (stockage plein ou bloqué). Les modifications n'ont pas été appliquées.",
    ]);
    expect(titresAffiches()).toEqual([]);
    expect(champ('titre').value).toBe('Migration CRM');
  });

  test('l’avertissement des projets écartés disparaît après le premier enregistrement', () => {
    localStorage.setItem(CLE, JSON.stringify([{ id: 'x', ...crm, meteo: 'bleu' }]));
    ouvrirLaPage();
    expect(document.querySelector('.avertissement')).not.toBeNull();

    ajouter({ titre: 'Audit', pm: 'Chloé Durand', debut: '2026-12-19' });

    expect(document.querySelector('.avertissement')).toBeNull();
    expect(stockes().map((p) => p.titre)).toEqual(['Audit']);
  });
});

describe('tri et filtres', () => {
  const portefeuille = [
    { titre: 'Migration CRM', pm: 'Alice Martin', debut: '2026-12-01', fin: '2027-03-31', meteo: 'vert' },
    { titre: 'Refonte intranet', pm: 'Bruno Petit', debut: '2026-10-15', fin: '', meteo: 'rouge' },
    { titre: 'Audit sécurité', pm: 'Alice Martin', debut: '2026-09-01', fin: '2027-01-15', meteo: 'orange' },
    { titre: 'Nouveau site', pm: 'Bruno Petit', debut: '2026-11-01', fin: '2027-02-28', meteo: 'rouge' },
  ];

  const filtre = (nom) => document.getElementById(`filtre-${nom}`);
  const etatVide = () => document.querySelector('.etat-vide')?.textContent;

  function choisir(nom, valeur) {
    filtre(nom).value = valeur;
    filtre(nom).dispatchEvent(new Event('change'));
  }

  function ouvrirAvecLePortefeuille() {
    ouvrirLaPage();
    for (const projet of portefeuille) ajouter(projet);
  }

  test('à l’ouverture, la liste est triée par météo : rouge, orange, vert', () => {
    ouvrirAvecLePortefeuille();

    ouvrirLaPage(); // la liste vient du stockage, pas de l'ordre de saisie

    expect(titresAffiches()).toEqual(['Refonte intranet', 'Nouveau site', 'Audit sécurité', 'Migration CRM']);
  });

  test('tri par date de fin : la plus proche d’abord, sans date de fin en bas', () => {
    ouvrirAvecLePortefeuille();

    choisir('tri', 'fin');

    expect(titresAffiches()).toEqual(['Audit sécurité', 'Nouveau site', 'Migration CRM', 'Refonte intranet']);
  });

  test('le filtre PM propose les PM présents, sans doublon', () => {
    ouvrirAvecLePortefeuille();

    expect([...filtre('pm').options].map((o) => o.textContent)).toEqual(['Tous', 'Alice Martin', 'Bruno Petit']);
  });

  test('filtre par météo, puis par PM, puis les deux cumulés', () => {
    ouvrirAvecLePortefeuille();

    choisir('meteo', 'rouge');
    expect(titresAffiches()).toEqual(['Refonte intranet', 'Nouveau site']);

    choisir('meteo', '');
    choisir('pm', 'Alice Martin');
    expect(titresAffiches()).toEqual(['Audit sécurité', 'Migration CRM']);

    choisir('meteo', 'vert');
    expect(titresAffiches()).toEqual(['Migration CRM']);
  });

  test('aucun projet ne correspond : message dédié, distinct du portefeuille vide', () => {
    ouvrirAvecLePortefeuille();

    choisir('meteo', 'vert');
    choisir('pm', 'Bruno Petit');

    expect(titresAffiches()).toEqual([]);
    expect(etatVide()).toBe('Aucun projet ne correspond aux filtres');
  });

  test('portefeuille vide : le message habituel, même avec un filtre choisi', () => {
    ouvrirLaPage();

    choisir('meteo', 'rouge');

    expect(etatVide()).toBe('Pas de projet dans le portefeuille actuellement');
  });

  test('un projet ajouté pendant un filtre n’apparaît que s’il correspond', () => {
    ouvrirAvecLePortefeuille();
    choisir('meteo', 'rouge');

    ajouter({ titre: 'Projet vert', pm: 'Chloé Durand', debut: '2026-12-19', meteo: 'vert' });
    ajouter({ titre: 'Projet rouge', pm: 'Chloé Durand', debut: '2026-12-19', meteo: 'rouge' });

    expect(titresAffiches()).toEqual(['Refonte intranet', 'Nouveau site', 'Projet rouge']);
    expect([...filtre('pm').options].map((o) => o.textContent)).toContain('Chloé Durand');
  });

  test('le dernier projet du PM filtré est supprimé : le filtre revient à « Tous »', () => {
    ouvrirAvecLePortefeuille();
    ajouter({ titre: 'Seul projet de Chloé', pm: 'Chloé Durand', debut: '2026-12-19' });
    choisir('pm', 'Chloé Durand');
    repondreALaConfirmation(true);

    cliquerSupprimer('Seul projet de Chloé');

    expect(filtre('pm').value).toBe('');
    expect(titresAffiches()).toHaveLength(4);
  });

  test('trier et filtrer ne changent pas l’ordre enregistré', () => {
    ouvrirAvecLePortefeuille();
    const avant = stockes();

    choisir('tri', 'fin');
    choisir('meteo', 'rouge');

    expect(stockes()).toEqual(avant);
    expect(avant.map((p) => p.titre)).toEqual(portefeuille.map((p) => p.titre));
  });

  test('au rechargement, tri et filtres reviennent au réglage par défaut', () => {
    ouvrirAvecLePortefeuille();
    choisir('tri', 'fin');
    choisir('meteo', 'rouge');
    choisir('pm', 'Bruno Petit');

    ouvrirLaPage();

    expect([filtre('tri').value, filtre('meteo').value, filtre('pm').value]).toEqual(['meteo', '', '']);
    expect(titresAffiches()).toHaveLength(4);
  });
});

describe('registre RAID', () => {
  const CLE_RAID = 'pm-cockpit.raid';
  const intranet = { titre: 'Refonte intranet', pm: 'Bruno Petit', debut: '2026-10-15' };

  const carte = (titre) => [...document.querySelectorAll('.projet')].find((c) => c.querySelector('.projet-titre').textContent === titre);
  const champRaid = (nom) => document.getElementById(`raid-${nom}`);
  const enteteElement = (el) => ['id', 'type', 'statut'].map((nom) => el.querySelector(`.element-raid-${nom}`).textContent).join(' · ');
  const entetes = () => [...document.querySelectorAll('.element-raid')].map(enteteElement);
  const erreursRaid = () => [...document.querySelectorAll('.erreurs-raid p')].map((p) => p.textContent);
  const registresStockes = () => JSON.parse(localStorage.getItem(CLE_RAID));
  const idDuProjet = (titre) => stockes().find((p) => p.titre === titre).id;

  function ouvrirLeRegistre(titre) {
    document.querySelector(`.bouton-registre[aria-label="Registre RAID ${titre}"]`).click();
  }

  function ajouterElement(valeurs) {
    for (const [nom, valeur] of Object.entries(valeurs)) champRaid(nom).value = valeur;
    document.querySelector('.bouton-valider-raid').click();
  }

  function cliquerSurElement(libelle, id) {
    document.querySelector(`.element-raid button[aria-label="${libelle} ${id}"]`).click();
  }

  test('un projet sans élément : le registre s’ouvre sous sa carte, avec le message et le formulaire', () => {
    ouvrirLaPage();
    ajouter(crm);

    ouvrirLeRegistre('Migration CRM');

    const panneau = carte('Migration CRM').querySelector('.registre-raid');
    expect(panneau).not.toBeNull();
    expect(panneau.querySelector('.registre-vide').textContent).toBe('Aucun élément dans le registre');
    expect(panneau.querySelector('.formulaire-raid')).not.toBeNull();
  });

  test('un second clic sur le bouton referme le registre', () => {
    ouvrirLaPage();
    ajouter(crm);
    ouvrirLeRegistre('Migration CRM');

    ouvrirLeRegistre('Migration CRM');

    expect(document.querySelector('.registre-raid')).toBeNull();
  });

  test('un seul registre ouvert à la fois : ouvrir celui d’un autre projet ferme le premier', () => {
    ouvrirLaPage();
    ajouter(crm);
    ajouter(intranet);
    ouvrirLeRegistre('Migration CRM');

    ouvrirLeRegistre('Refonte intranet');

    expect(document.querySelectorAll('.registre-raid')).toHaveLength(1);
    expect(carte('Refonte intranet').querySelector('.registre-raid')).not.toBeNull();
  });

  test('ajout : l’élément apparaît, Ouvert, sourcé, avec la ligne « créé » datée du jour, et il est enregistré', () => {
    ouvrirLaPage();
    ajouter(crm);
    ouvrirLeRegistre('Migration CRM');

    ajouterElement({ type: 'action', intitule: 'Valider le budget', porteur: 'Alice Martin', echeance: '2027-01-15' });

    expect(entetes()).toEqual(['ACT-1 · Action · Ouvert']);
    expect(document.querySelector('.element-raid-source').textContent).toBe('Source : saisie manuelle');
    expect(document.querySelector('.element-raid-historique li').textContent).toBe('19/12/2026 : créé');
    expect(registresStockes()[idDuProjet('Migration CRM')]).toEqual([
      expect.objectContaining({ id: 'ACT-1', intitule: 'Valider le budget', statut: 'ouvert' }),
    ]);
    expect(champRaid('intitule').value).toBe('');
  });

  test('champ obligatoire manquant : message clair et rien n’est enregistré', () => {
    ouvrirLaPage();
    ajouter(crm);
    ouvrirLeRegistre('Migration CRM');

    ajouterElement({ porteur: 'Alice Martin' });

    expect(erreursRaid()).toEqual(['Champs obligatoires à remplir : Type, Intitulé.']);
    expect(localStorage.getItem(CLE_RAID)).toBeNull();
    expect(entetes()).toEqual([]);
    expect(champRaid('porteur').value).toBe('Alice Martin');
  });

  test('les ids se suivent par type et chaque projet a sa propre numérotation', () => {
    ouvrirLaPage();
    ajouter(crm);
    ajouter(intranet);
    ouvrirLeRegistre('Migration CRM');
    for (const type of ['action', 'action', 'risque', 'probleme', 'decision']) {
      ajouterElement({ type, intitule: 'Élément', probabilite: '3', impact: '4' });
    }

    ouvrirLeRegistre('Refonte intranet');
    ajouterElement({ type: 'action', intitule: 'Élément' });

    expect(entetes()).toEqual(['ACT-1 · Action · Ouvert']);
    expect(registresStockes()[idDuProjet('Migration CRM')].map((e) => e.id)).toEqual([
      'ACT-1',
      'ACT-2',
      'RSK-1',
      'PB-1',
      'DEC-1',
    ]);
  });

  test('modification : le statut change et l’historique garde une ligne datée', () => {
    ouvrirLaPage();
    ajouter(crm);
    ouvrirLeRegistre('Migration CRM');
    ajouterElement({ type: 'action', intitule: 'Valider le budget' });
    vi.setSystemTime(new Date('2026-12-20T10:00:00+01:00'));

    cliquerSurElement('Modifier', 'ACT-1');
    ajouterElement({ statut: 'en-cours' });

    expect(entetes()).toEqual(['ACT-1 · Action · En cours']);
    expect([...document.querySelectorAll('.element-raid-historique li')].map((li) => li.textContent)).toEqual([
      '19/12/2026 : créé',
      '20/12/2026 : statut En cours',
    ]);
    expect(document.querySelector('.formulaire-raid-titre').textContent).toBe('Nouvel élément');
  });

  test('clôture : l’élément passe à Clos, reste affiché, et n’a plus de bouton « Clore »', () => {
    ouvrirLaPage();
    ajouter(crm);
    ouvrirLeRegistre('Migration CRM');
    ajouterElement({ type: 'risque', intitule: 'Retard fournisseur', probabilite: '2', impact: '3' });
    vi.setSystemTime(new Date('2026-12-21T10:00:00+01:00'));

    cliquerSurElement('Clore', 'RSK-1');

    expect(entetes()).toEqual(['RSK-1 · Risque · Clos']);
    expect(document.querySelector('.element-raid-historique li:last-child').textContent).toBe('21/12/2026 : clos');
    expect(document.querySelector('.bouton-clore')).toBeNull();
    expect(registresStockes()[idDuProjet('Migration CRM')][0].statut).toBe('clos');
  });

  test('risque : sans probabilité ni impact, refusé avec un message ; évalué 3 × 5, affiché Haute et enregistré', () => {
    ouvrirLaPage();
    ajouter(crm);
    ouvrirLeRegistre('Migration CRM');

    ajouterElement({ type: 'risque', intitule: 'Retard fournisseur' });
    expect(erreursRaid()).toEqual(['Champs obligatoires à remplir : Probabilité, Impact.']);
    expect(entetes()).toEqual([]);

    ajouterElement({ probabilite: '3', impact: '5' });
    expect(entetes()).toEqual(['RSK-1 · Risque · Ouvert']);
    expect(document.querySelector('.element-raid-criticite .etiquette').textContent).toBe('Haute');
    expect(document.querySelector('.element-raid-evaluation').textContent).toBe('Probabilité 3 · Impact 5');
    expect(registresStockes()[idDuProjet('Migration CRM')][0]).toMatchObject({ probabilite: 3, impact: 5 });
  });

  // La date du jour des tests est le 19/12/2026 (vi.setSystemTime plus haut).
  const indicateursDe = (titre) => {
    const projet = [...document.querySelectorAll('.projet')].find((p) => p.querySelector('.projet-titre').textContent === titre);
    return { retards: projet.querySelector('.projet-retards').textContent, risques: projet.querySelector('.projet-risques').textContent };
  };

  test('indicateurs : un projet sans registre affiche 0 et 0', () => {
    ouvrirLaPage();
    ajouter(crm);

    expect(indicateursDe('Migration CRM')).toEqual({ retards: '0', risques: '0' });
  });

  test('indicateurs : mis à jour dès qu’un élément est ajouté ou clos, pour le seul projet concerné', () => {
    ouvrirLaPage();
    ajouter(crm);
    ajouter(intranet);
    ouvrirLeRegistre('Migration CRM');

    ajouterElement({ type: 'action', intitule: 'Relancer le fournisseur', echeance: '2026-12-18' });
    ajouterElement({ type: 'action', intitule: 'Valider le budget', echeance: '2026-12-19' });
    ajouterElement({ type: 'risque', intitule: 'Retard fournisseur', probabilite: '3', impact: '5' });

    expect(indicateursDe('Migration CRM')).toEqual({ retards: '1', risques: '1' });
    expect(indicateursDe('Refonte intranet')).toEqual({ retards: '0', risques: '0' });

    cliquerSurElement('Clore', 'ACT-1');

    expect(indicateursDe('Migration CRM')).toEqual({ retards: '0', risques: '1' });
  });

  test('les éléments sont toujours là après un rechargement de la page', () => {
    ouvrirLaPage();
    ajouter(crm);
    ouvrirLeRegistre('Migration CRM');
    ajouterElement({ type: 'decision', intitule: 'Choisir l’hébergeur' });

    ouvrirLaPage();
    ouvrirLeRegistre('Migration CRM');

    expect(entetes()).toEqual(['DEC-1 · Décision · Ouvert']);
  });

  test('un projet enregistré avant cette version : toujours là, inchangé, avec un registre vide', () => {
    const ancien = '[{"id":"p-ancien","titre":"Audit sécurité","pm":"Chloé Durand","debut":"2026-09-01","fin":null,"meteo":"orange"}]';
    localStorage.setItem(CLE, ancien);
    ouvrirLaPage();

    ouvrirLeRegistre('Audit sécurité');
    ajouterElement({ type: 'action', intitule: 'Relire le rapport' });

    expect(localStorage.getItem(CLE)).toBe(ancien);
    expect(registresStockes()['p-ancien'].map((e) => e.id)).toEqual(['ACT-1']);
  });

  test('le registre reste ouvert, et garde la saisie, quand la liste des projets est réaffichée', () => {
    ouvrirLaPage();
    ajouter(crm);
    ouvrirLeRegistre('Migration CRM');
    champRaid('intitule').value = 'En cours de saisie';

    document.getElementById('filtre-tri').value = 'fin';
    document.getElementById('filtre-tri').dispatchEvent(new Event('change'));

    expect(carte('Migration CRM').querySelector('.registre-raid')).not.toBeNull();
    expect(champRaid('intitule').value).toBe('En cours de saisie');
  });

  test('supprimer un projet supprime aussi son registre, et seulement le sien', () => {
    ouvrirLaPage();
    ajouter(crm);
    ajouter(intranet);
    ouvrirLeRegistre('Refonte intranet');
    ajouterElement({ type: 'action', intitule: 'Garder' });
    ouvrirLeRegistre('Migration CRM');
    ajouterElement({ type: 'action', intitule: 'Supprimer avec le projet' });
    const idCrm = idDuProjet('Migration CRM');
    const idIntranet = idDuProjet('Refonte intranet');
    const confirmation = repondreALaConfirmation(true);

    cliquerSupprimer('Migration CRM');

    expect(confirmation).toHaveBeenCalledWith('Supprimer le projet « Migration CRM », son registre RAID et ses comptes rendus ?');
    expect(Object.keys(registresStockes())).toEqual([idIntranet]);
    expect(registresStockes()[idCrm]).toBeUndefined();
    expect(document.querySelector('.registre-raid')).toBeNull();
  });

  test('stockage plein ou bloqué : message dans le registre, et l’élément n’est pas ajouté', () => {
    ouvrirLaPage();
    ajouter(crm);
    ouvrirLeRegistre('Migration CRM');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Stockage plein', 'QuotaExceededError');
    });

    ajouterElement({ type: 'action', intitule: 'Valider le budget' });

    expect(erreursRaid()).toEqual([
      "Impossible d'enregistrer dans ce navigateur (stockage plein ou bloqué). Les modifications n'ont pas été appliquées.",
    ]);
    expect(entetes()).toEqual([]);
    expect(champRaid('intitule').value).toBe('Valider le budget');
  });
});

describe('filtres du registre RAID', () => {
  const CLE_RAID = 'pm-cockpit.raid';
  const intranet = { titre: 'Refonte intranet', pm: 'Bruno Petit', debut: '2026-10-15' };

  const champRaid = (nom) => document.getElementById(`raid-${nom}`);
  const filtre = (nom) => document.getElementById(`raid-filtre-${nom}`);
  const idsAffiches = () => [...document.querySelectorAll('.element-raid-id')].map((e) => e.textContent);
  const valeursDesFiltres = () => ['type', 'porteur', 'statut'].map((nom) => filtre(nom).value);

  function ouvrirLeRegistre(titre) {
    document.querySelector(`.bouton-registre[aria-label="Registre RAID ${titre}"]`).click();
  }

  function validerElement(valeurs) {
    for (const [nom, valeur] of Object.entries(valeurs)) champRaid(nom).value = valeur;
    document.querySelector('.bouton-valider-raid').click();
  }

  function choisir(nom, valeur) {
    filtre(nom).value = valeur;
    filtre(nom).dispatchEvent(new Event('change'));
  }

  // Un projet dont le registre contient ACT-1 (S. Roux), ACT-2 (Alice Martin) et RSK-1 (S. Roux).
  function ouvrirAvecUnRegistre() {
    ouvrirLaPage();
    ajouter(crm);
    ouvrirLeRegistre('Migration CRM');
    validerElement({ type: 'action', intitule: 'Relancer le fournisseur', porteur: 'S. Roux' });
    validerElement({ type: 'action', intitule: 'Valider le budget', porteur: 'Alice Martin' });
    validerElement({ type: 'risque', intitule: 'Retard de livraison', porteur: 'S. Roux', probabilite: '4', impact: '4' });
  }

  test('les actions ouvertes de S. Roux', () => {
    ouvrirAvecUnRegistre();
    document.querySelector('.bouton-clore[aria-label="Clore ACT-2"]').click();

    choisir('type', 'action');
    choisir('porteur', 'S. Roux');
    choisir('statut', 'ouvert');

    expect(idsAffiches()).toEqual(['ACT-1']);
  });

  test('un élément ajouté pendant un filtre n’apparaît que s’il correspond, mais il est bien enregistré', () => {
    ouvrirAvecUnRegistre();
    choisir('type', 'risque');

    validerElement({ type: 'action', intitule: 'Hors filtre' });
    validerElement({ type: 'risque', intitule: 'Dans le filtre', probabilite: '1', impact: '2' });

    expect(idsAffiches()).toEqual(['RSK-1', 'RSK-2']);
    expect(Object.values(JSON.parse(localStorage.getItem(CLE_RAID)))[0].map((e) => e.id)).toEqual([
      'ACT-1',
      'ACT-2',
      'RSK-1',
      'ACT-3',
      'RSK-2',
    ]);
  });

  test('un élément modifié qui ne correspond plus au filtre disparaît de l’affichage', () => {
    ouvrirAvecUnRegistre();
    choisir('statut', 'ouvert');

    document.querySelector('.bouton-clore[aria-label="Clore RSK-1"]').click();

    expect(idsAffiches()).toEqual(['ACT-1', 'ACT-2']);
  });

  test('porteur modifié : si le porteur filtré n’existe plus, le filtre revient à « Tous »', () => {
    ouvrirAvecUnRegistre();
    choisir('porteur', 'Alice Martin');

    document.querySelector('.bouton-modifier-element[aria-label="Modifier ACT-2"]').click();
    validerElement({ porteur: 'Bruno Petit' });

    expect(filtre('porteur').value).toBe('');
    // La liste montre bien « Tous », et pas une case vide (aucune option choisie).
    expect(filtre('porteur').selectedOptions[0]?.textContent).toBe('Tous');
    expect(idsAffiches()).toEqual(['ACT-1', 'ACT-2', 'RSK-1']);
  });

  test('filtrer ne change ni l’ordre ni le contenu enregistrés', () => {
    ouvrirAvecUnRegistre();
    const avant = localStorage.getItem(CLE_RAID);

    choisir('type', 'risque');
    choisir('porteur', 'S. Roux');
    document.querySelector('.bouton-reinitialiser-raid').click();

    expect(localStorage.getItem(CLE_RAID)).toBe(avant);
  });

  test('les filtres sont propres à chaque projet : le registre d’un autre projet s’ouvre sur « Tous »', () => {
    ouvrirAvecUnRegistre();
    ajouter(intranet);
    choisir('type', 'action');
    choisir('statut', 'clos');

    ouvrirLeRegistre('Refonte intranet');

    expect(valeursDesFiltres()).toEqual(['', '', '']);
    expect(document.querySelector('.registre-vide').textContent).toBe('Aucun élément dans le registre');
  });

  test('au rechargement, les filtres reviennent à « Tous »', () => {
    ouvrirAvecUnRegistre();
    choisir('type', 'risque');
    choisir('porteur', 'S. Roux');

    ouvrirLaPage();
    ouvrirLeRegistre('Migration CRM');

    expect(valeursDesFiltres()).toEqual(['', '', '']);
    expect(idsAffiches()).toEqual(['ACT-1', 'ACT-2', 'RSK-1']);
  });
});
