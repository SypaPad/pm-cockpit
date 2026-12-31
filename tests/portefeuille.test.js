// @vitest-environment jsdom
import { beforeEach, describe, expect, test } from 'vitest';
import { afficherPortefeuille } from '../src/portefeuille.js';

const projetA = { id: 'a', titre: 'Migration CRM', pm: 'Alice Martin', debut: '2026-12-01', fin: '2027-03-31', meteo: 'vert' };
const projetB = { id: 'b', titre: 'Refonte intranet', pm: 'Bruno Petit', debut: '2026-10-15', fin: null, meteo: 'orange' };
const projetC = { id: 'c', titre: 'Audit sécurité', pm: 'Chloé Durand', debut: '2026-09-01', fin: '2026-09-01', meteo: 'rouge' };

let zone;

beforeEach(() => {
  document.body.innerHTML = '<section id="zone"></section>';
  zone = document.getElementById('zone');
});

function texte(selecteur, racine = zone) {
  return racine.querySelector(selecteur)?.textContent;
}

describe('état vide', () => {
  test('sans projet, la page affiche le message prévu et aucun tableau', () => {
    afficherPortefeuille(zone, []);

    expect(texte('.etat-vide')).toBe('Pas de projet dans le portefeuille actuellement');
    expect(zone.querySelector('table')).toBeNull();
  });

  test('le message de liste vide peut être remplacé (cas des filtres qui masquent tout)', () => {
    afficherPortefeuille(zone, [], { messageVide: 'Aucun projet ne correspond aux filtres' });

    expect(texte('.etat-vide')).toBe('Aucun projet ne correspond aux filtres');
  });
});

describe('liste des projets', () => {
  test('chaque projet montre titre, PM, dates au format JJ/MM/AAAA et météo', () => {
    afficherPortefeuille(zone, [projetA]);
    const carte = zone.querySelector('.projet');

    expect(texte('.projet-titre', carte)).toBe('Migration CRM');
    expect(texte('.projet-pm', carte)).toBe('Alice Martin');
    expect(texte('.projet-debut', carte)).toBe('01/12/2026');
    expect(texte('.projet-fin', carte)).toBe('31/03/2027');
    expect(texte('.meteo', carte)).toBe('Vert');
    expect(zone.querySelector('.etat-vide')).toBeNull();
  });

  test('sans date de fin, la case « Fin » affiche un tiret', () => {
    afficherPortefeuille(zone, [projetB]);

    expect(texte('.projet-fin')).toBe('—');
  });

  test('un vrai tableau : titres de colonnes dans l’ordre, et chaque case sous le sien', () => {
    afficherPortefeuille(zone, [projetA]);
    const colonnes = ['Projet', 'PM', 'Début', 'Fin', 'Météo', 'Actions en retard', 'Risques hauts', 'Actions'];
    const titres = [...zone.querySelectorAll('thead th')];

    expect(titres.map((t) => t.textContent)).toEqual(colonnes);
    expect(titres.every((t) => t.scope === 'col')).toBe(true);
    expect(zone.querySelector('.projet th').scope).toBe('row');
    // Sur téléphone, les titres sont cachés : chaque case porte son propre libellé.
    expect([...zone.querySelector('.projet tr').children].map((c) => c.dataset.libelle)).toEqual(colonnes);
  });

  test('les projets sont affichés dans l’ordre, chacun avec la couleur de sa météo', () => {
    afficherPortefeuille(zone, [projetA, projetB, projetC]);
    const cartes = [...zone.querySelectorAll('.projet')];

    expect(cartes.map((c) => texte('.projet-titre', c))).toEqual(['Migration CRM', 'Refonte intranet', 'Audit sécurité']);
    expect(cartes.map((c) => c.querySelector('.meteo').className)).toEqual([
      'meteo meteo-vert',
      'meteo meteo-orange',
      'meteo meteo-rouge',
    ]);
    expect(cartes.map((c) => texte('.meteo', c))).toEqual(['Vert', 'Orange', 'Rouge']);
  });

  test('un nouvel affichage remplace le précédent au lieu de s’y ajouter', () => {
    afficherPortefeuille(zone, [projetA, projetB]);
    afficherPortefeuille(zone, [projetC]);

    expect(zone.querySelectorAll('.projet')).toHaveLength(1);
  });
});

describe('sécurité', () => {
  test('du HTML dans un titre ou un nom de PM est affiché comme du texte, sans créer d’élément', () => {
    const piege = { ...projetA, titre: '<img src=x onerror="alert(1)">', pm: '<b>Alice</b>' };

    afficherPortefeuille(zone, [piege]);

    expect(texte('.projet-titre')).toBe('<img src=x onerror="alert(1)">');
    expect(texte('.projet-pm')).toBe('<b>Alice</b>');
    expect(zone.querySelector('img')).toBeNull();
    expect(zone.querySelector('b')).toBeNull();
  });
});

describe('projets écartés au chargement', () => {
  test('aucun message quand rien n’a été écarté', () => {
    afficherPortefeuille(zone, [projetA], { ecartes: 0 });

    expect(zone.querySelector('.avertissement')).toBeNull();
  });

  test('un projet écarté : message au singulier, qui prévient de la suppression définitive', () => {
    afficherPortefeuille(zone, [projetA], { ecartes: 1 });

    expect(texte('.avertissement')).toBe(
      '1 projet illisible a été écarté. Il sera définitivement supprimé au prochain enregistrement.',
    );
  });

  test('plusieurs projets écartés : message au pluriel, même si la liste est vide', () => {
    afficherPortefeuille(zone, [], { ecartes: 2 });

    expect(texte('.avertissement')).toBe(
      '2 projets illisibles ont été écartés. Ils seront définitivement supprimés au prochain enregistrement.',
    );
    expect(texte('.etat-vide')).toBe('Pas de projet dans le portefeuille actuellement');
  });
});

describe('bouton « Modifier »', () => {
  test('sans rappel onModifier, les cartes n’ont pas de bouton', () => {
    afficherPortefeuille(zone, [projetA]);

    expect(zone.querySelector('button')).toBeNull();
  });

  test('chaque carte a un bouton qui transmet son propre projet', () => {
    const recus = [];
    afficherPortefeuille(zone, [projetA, projetB], { onModifier: (projet) => recus.push(projet) });

    const boutons = zone.querySelectorAll('.bouton-modifier');
    boutons[1].click();

    expect(boutons).toHaveLength(2);
    expect(boutons[1].textContent).toBe('Modifier');
    expect(boutons[1].getAttribute('aria-label')).toBe('Modifier Refonte intranet');
    expect(recus).toEqual([projetB]);
  });
});

describe('bouton « Supprimer »', () => {
  test('chaque carte a un bouton qui transmet son propre projet', () => {
    const recus = [];
    afficherPortefeuille(zone, [projetA, projetB], { onSupprimer: (projet) => recus.push(projet) });

    const boutons = zone.querySelectorAll('.bouton-supprimer');
    boutons[0].click();

    expect(boutons).toHaveLength(2);
    expect(boutons[0].textContent).toBe('Supprimer');
    expect(boutons[0].getAttribute('aria-label')).toBe('Supprimer Migration CRM');
    expect(recus).toEqual([projetA]);
  });
});

describe('bouton « Registre RAID »', () => {
  test('chaque carte a un bouton qui transmet son propre projet', () => {
    const recus = [];
    afficherPortefeuille(zone, [projetA, projetB], { onRegistre: (projet) => recus.push(projet) });

    const boutons = zone.querySelectorAll('.bouton-registre');
    boutons[1].click();

    expect(boutons).toHaveLength(2);
    expect(boutons[1].textContent).toBe('Registre RAID');
    expect(boutons[1].getAttribute('aria-label')).toBe('Registre RAID Refonte intranet');
    expect(boutons[1].getAttribute('aria-expanded')).toBe('false');
    expect(recus).toEqual([projetB]);
  });

  test('le panneau ouvert est placé sous la ligne de son projet, sur toute la largeur, et seulement celle-là', () => {
    const panneau = document.createElement('section');
    panneau.className = 'registre-raid';

    afficherPortefeuille(zone, [projetA, projetB], { onRegistre: () => {}, panneau: { idProjet: 'b', element: panneau } });
    const [carteA, carteB] = zone.querySelectorAll('.projet');

    expect(carteB.lastElementChild.children).toHaveLength(1);
    expect(carteB.lastElementChild.firstElementChild.colSpan).toBe(zone.querySelectorAll('thead th').length);
    expect(carteB.lastElementChild.firstElementChild.firstElementChild).toBe(panneau);
    expect(carteA.querySelector('.registre-raid')).toBeNull();
    expect(carteB.querySelector('.bouton-registre').getAttribute('aria-expanded')).toBe('true');
    expect(carteA.querySelector('.bouton-registre').getAttribute('aria-expanded')).toBe('false');
  });
});

describe('indicateurs du projet', () => {
  test('chaque carte affiche ses actions en retard et ses risques Hauts', () => {
    const parProjet = { a: { actionsEnRetard: 2, risquesHauts: 1 }, b: { actionsEnRetard: 0, risquesHauts: 3 } };
    afficherPortefeuille(zone, [projetA, projetB], { indicateurs: (projet) => parProjet[projet.id] });
    const cartes = [...zone.querySelectorAll('.projet')];

    expect(cartes.map((c) => texte('.projet-retards', c))).toEqual(['2', '0']);
    expect(cartes.map((c) => texte('.projet-risques', c))).toEqual(['1', '3']);
    // Un nombre supérieur à 0 est mis en valeur.
    expect(cartes.map((c) => c.querySelectorAll('.a-signaler').length)).toEqual([2, 1]);
  });

  test('« 0 » est affiché quand il n’y a rien à signaler', () => {
    afficherPortefeuille(zone, [projetA], { indicateurs: () => ({ actionsEnRetard: 0, risquesHauts: 0 }) });

    expect(texte('.projet-retards')).toBe('0');
    expect(texte('.projet-risques')).toBe('0');
    expect(zone.querySelector('.a-signaler')).toBeNull();
  });

  test('sans calcul d’indicateurs fourni, les cases affichent un tiret', () => {
    afficherPortefeuille(zone, [projetA]);

    expect(texte('.projet-retards')).toBe('—');
    expect(texte('.projet-risques')).toBe('—');
  });
});
