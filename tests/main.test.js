// @vitest-environment jsdom
// Simule l'ouverture (ou le rechargement) de la page : on lance main.js comme le ferait le navigateur.
import { beforeEach, expect, test, vi } from 'vitest';

const projet = { id: 'a', titre: 'Migration CRM', pm: 'Alice Martin', debut: '2026-12-01', fin: null, meteo: 'vert' };

async function ouvrirLaPage() {
  document.body.innerHTML = '<main id="app"></main>';
  vi.resetModules(); // pour que main.js s'exécute à nouveau, comme à chaque chargement de page
  await import('../src/main.js');
}

beforeEach(() => {
  localStorage.clear();
});

test('à l’ouverture, la page affiche l’accueil puis les projets enregistrés', async () => {
  localStorage.setItem('pm-cockpit.projets', JSON.stringify([projet]));

  await ouvrirLaPage();

  expect(document.querySelector('h1').textContent).toBe('PM Cockpit');
  expect(document.querySelector('.projet-titre').textContent).toBe('Migration CRM');
});

test('sans projet enregistré, la page affiche l’état vide', async () => {
  await ouvrirLaPage();

  expect(document.querySelector('.etat-vide').textContent).toBe('Pas de projet dans le portefeuille actuellement');
});

test('un projet illisible est écarté et signalé, les autres sont affichés', async () => {
  localStorage.setItem('pm-cockpit.projets', JSON.stringify([projet, { ...projet, id: 'b', meteo: 'bleu' }]));

  await ouvrirLaPage();

  expect(document.querySelectorAll('.projet')).toHaveLength(1);
  expect(document.querySelector('.avertissement').textContent).toBe(
    '1 projet illisible a été écarté. Il sera définitivement supprimé au prochain enregistrement.',
  );
});
