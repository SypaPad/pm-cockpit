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
    expect(document.querySelector('.meteo').textContent).toBe('Météo : Rouge');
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

    expect(confirmation).toHaveBeenCalledWith('Supprimer le projet « Migration CRM » ?');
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
