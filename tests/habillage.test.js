// @vitest-environment jsdom
// Structure dont l'habillage a besoin : ordre des blocs (donc aussi ordre au clavier), en-tête, étiquettes.
// Les couleurs et la mise en page se jugent dans un vrai navigateur.
import { beforeEach, describe, expect, test } from 'vitest';
import { afficherAccueil } from '../src/accueil.js';
import { demarrerApplication } from '../src/application.js';
import { creerRegistreRaid } from '../src/registre-raid.js';

const vientAvant = (a, b) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('ordre de la page', () => {
  beforeEach(() => {
    localStorage.clear();
    const projet = { id: 'a', titre: 'Projet A', pm: 'Alice', debut: '2026-12-01', fin: null, meteo: 'vert' };
    localStorage.setItem('pm-cockpit.projets', JSON.stringify([projet]));
    document.body.innerHTML = '<main id="app"></main>';
    const app = document.getElementById('app');
    afficherAccueil(app);
    demarrerApplication(app);
  });

  test('le portefeuille vient avant le formulaire, et les filtres avant le portefeuille', () => {
    const [filtres, projet, formulaire] = ['.barre-filtres', '.projet', '.formulaire-projet'].map((s) => document.querySelector(s));
    expect(vientAvant(filtres, projet)).toBe(true);
    expect(vientAvant(projet, formulaire)).toBe(true);
  });

  test('le titre et la version sont regroupés dans l’en-tête', () => {
    const entete = document.querySelector('header');
    expect(entete.querySelector('h1').textContent).toBe('PM Cockpit');
    expect(entete.querySelector('.version')).not.toBeNull();
  });
});

describe('étiquettes du registre', () => {
  function afficher(plus) {
    const panneau = creerRegistreRaid({ onValider() {}, onClore() {} });
    panneau.ouvrir([{
      id: 'X-1', type: 'action', intitule: 'Un élément', porteur: '', echeance: null, statut: 'ouvert',
      source: 'saisie manuelle', historique: [], ...plus,
    }]);
    return panneau.element.querySelector('.element-raid');
  }

  test.each([['action', 'Action'], ['risque', 'Risque'], ['probleme', 'Problème'], ['decision', 'Décision']])(
    'le type %s a son étiquette, avec le mot écrit',
    (type, libelle) => {
      const carte = afficher({ type });
      expect(carte.querySelector(`.etiquette.type-${type}`).textContent).toBe(libelle);
    },
  );

  test.each([[5, 5, 'haute', 'Haute'], [3, 3, 'moyenne', 'Moyenne'], [1, 1, 'basse', 'Basse'], [null, null, 'non-evaluee', 'Non évaluée']])(
    'criticité %s × %s : étiquette %s',
    (probabilite, impact, classe, libelle) => {
      const carte = afficher({ type: 'risque', probabilite, impact });
      expect(carte.querySelector(`.etiquette.criticite-${classe}`).textContent).toBe(libelle);
    },
  );

  test('un vrai tableau : titres de colonnes, référence en titre de ligne, libellé repris sur chaque case', () => {
    const ligne = afficher({});
    const titres = [...ligne.closest('table').querySelectorAll('thead th[scope=col]')].map((th) => th.textContent);
    expect(titres).toEqual(['Réf.', 'Type', 'Intitulé', 'Statut', 'Criticité', 'Porteur', 'Échéance', 'Actions']);
    expect([...ligne.children].map((c) => c.dataset.libelle)).toEqual(titres);
    expect(ligne.querySelector('th[scope=row]').textContent).toBe('X-1');
  });
});
