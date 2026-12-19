import { describe, test, expect, afterEach, vi } from 'vitest';
import {
  ajouterProjet,
  dateDuJour,
  formaterDate,
  modifierProjet,
  nouveauProjet,
  supprimerProjet,
} from '../src/projets.js';

const valide = { titre: 'Migration CRM', pm: 'Alice Martin', debut: '2026-12-01', fin: null, meteo: 'vert' };

function unProjet(donnees = valide) {
  return ajouterProjet([], donnees).projets;
}

afterEach(() => {
  vi.useRealTimers();
});

describe('dates', () => {
  test('les tests tournent en heure de Paris', () => {
    expect(process.env.TZ).toBe('Europe/Paris');
  });

  test('la date du jour reste le 19/12 à 00:30, heure de Paris (déjà le 18 en UTC)', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-19T00:30:00+01:00'));
    expect(dateDuJour()).toBe('2026-12-19');
  });

  test('la date du jour reste le 19/12 à 23:30, heure de Paris', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-19T23:30:00+01:00'));
    expect(dateDuJour()).toBe('2026-12-19');
  });

  test('une date AAAA-MM-JJ est affichée en JJ/MM/AAAA', () => {
    expect(formaterDate('2026-12-19')).toBe('19/12/2026');
    expect(formaterDate(null)).toBe('');
  });
});

describe('ajout', () => {
  test('valeurs par défaut : début à la date du jour, météo verte, pas de fin', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-19T10:00:00+01:00'));
    expect(nouveauProjet()).toEqual({ titre: '', pm: '', debut: '2026-12-19', fin: null, meteo: 'vert' });
  });

  test('un projet valide est ajouté avec un identifiant, sans toucher à la liste de départ', () => {
    const depart = [];
    const { projets, erreurs } = ajouterProjet(depart, { ...valide, titre: '  Migration CRM  ' });

    expect(erreurs).toEqual([]);
    expect(depart).toEqual([]);
    expect(projets).toHaveLength(1);
    expect(projets[0]).toEqual({ id: expect.any(String), ...valide });
  });

  test('un champ obligatoire vide est refusé, et le message nomme chaque champ manquant', () => {
    const { projets, erreurs } = ajouterProjet([], { titre: '', pm: '', debut: '' });

    expect(projets).toEqual([]);
    expect(erreurs).toEqual(['Champs obligatoires à remplir : Titre, Nom du PM, Date de début.']);
  });

  test('un champ fait seulement d’espaces compte comme vide', () => {
    const { projets, erreurs } = ajouterProjet([], { ...valide, titre: '   ', pm: ' \t ' });

    expect(projets).toEqual([]);
    expect(erreurs).toEqual(['Champs obligatoires à remplir : Titre, Nom du PM.']);
  });

  test('une date de fin antérieure au début est refusée', () => {
    const { projets, erreurs } = ajouterProjet([], { ...valide, fin: '2026-11-30' });

    expect(projets).toEqual([]);
    expect(erreurs).toEqual(['La date de fin doit être postérieure ou égale à la date de début.']);
  });

  test('une date de fin égale au début est acceptée', () => {
    const { projets, erreurs } = ajouterProjet([], { ...valide, fin: '2026-12-01' });

    expect(erreurs).toEqual([]);
    expect(projets[0].fin).toBe('2026-12-01');
  });

  test('une date de fin absente est acceptée et enregistrée à null', () => {
    const sansFin = { titre: valide.titre, pm: valide.pm, debut: valide.debut };
    expect(ajouterProjet([], sansFin).projets[0].fin).toBeNull();
    expect(ajouterProjet([], { ...valide, fin: '' }).projets[0].fin).toBeNull();
  });

  test('une météo hors de la liste est refusée', () => {
    const { projets, erreurs } = ajouterProjet([], { ...valide, meteo: 'bleu' });

    expect(projets).toEqual([]);
    expect(erreurs).toEqual(['Météo invalide : choisir parmi vert, orange, rouge.']);
  });
});

describe('modification', () => {
  test('tous les champs sauf la date de début sont modifiables', () => {
    const depart = unProjet();
    const id = depart[0].id;

    const { projets, erreurs } = modifierProjet(depart, id, {
      titre: 'Migration CRM v2',
      pm: 'Bruno Petit',
      fin: '2027-03-31',
      meteo: 'rouge',
    });

    expect(erreurs).toEqual([]);
    expect(projets[0]).toEqual({
      id,
      titre: 'Migration CRM v2',
      pm: 'Bruno Petit',
      debut: '2026-12-01',
      fin: '2027-03-31',
      meteo: 'rouge',
    });
    expect(depart[0].titre).toBe('Migration CRM');
  });

  test('une tentative de changer la date de début est bloquée', () => {
    const depart = unProjet();
    const id = depart[0].id;

    const { projets } = modifierProjet(depart, id, { debut: '2030-01-01', titre: 'Nouveau titre' });

    expect(projets[0].debut).toBe('2026-12-01');
    expect(projets[0].titre).toBe('Nouveau titre');
  });

  test('la date de fin est contrôlée par rapport à la date de début d’origine', () => {
    const depart = unProjet();
    const { projets, erreurs } = modifierProjet(depart, depart[0].id, { fin: '2026-11-01' });

    expect(projets).toBe(depart);
    expect(erreurs).toEqual(['La date de fin doit être postérieure ou égale à la date de début.']);
  });

  test('un champ obligatoire vidé est refusé', () => {
    const depart = unProjet();
    const { projets, erreurs } = modifierProjet(depart, depart[0].id, { titre: '  ' });

    expect(projets).toBe(depart);
    expect(erreurs).toEqual(['Champs obligatoires à remplir : Titre.']);
  });

  test('la date de fin peut être vidée', () => {
    const depart = unProjet({ ...valide, fin: '2027-01-31' });
    const { projets } = modifierProjet(depart, depart[0].id, { fin: '' });

    expect(projets[0].fin).toBeNull();
  });
});

describe('suppression', () => {
  test('seul le projet visé est retiré', () => {
    const premier = ajouterProjet([], valide).projets;
    const deux = ajouterProjet(premier, { ...valide, titre: 'Refonte intranet' }).projets;

    const restants = supprimerProjet(deux, deux[0].id);

    expect(restants.map((p) => p.titre)).toEqual(['Refonte intranet']);
    expect(deux).toHaveLength(2);
  });
});
