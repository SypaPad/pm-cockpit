// Base commune des tests de bout en bout : chaque test reçoit une page neuve (stockage vide) et surveillée.
import { expect, test as testDeBase } from '@playwright/test';

export { expect };

export const test = testDeBase.extend({
  page: async ({ page, context, baseURL }, utiliser) => {
    // Toute adresse extérieure est bloquée. Un test peut simuler l'API avec page.route(), qui passe avant.
    const appelsExterieurs = [];
    await context.route(
      (adresse) => adresse.origin !== baseURL,
      (route) => {
        appelsExterieurs.push(route.request().url());
        return route.abort();
      },
    );

    // Erreurs qu'un utilisateur ne verrait pas : script en panne, ou action bloquée par la CSP.
    const erreurs = [];
    page.on('pageerror', (erreur) => erreurs.push(erreur.message));
    page.on('console', (message) => {
      if (message.type() === 'error' && message.text().includes('Content Security Policy')) erreurs.push(message.text());
    });

    await page.goto('/');
    await utiliser(page);

    expect(appelsExterieurs, 'aucun appel vers l’extérieur').toEqual([]);
    expect(erreurs, 'aucune erreur dans la page').toEqual([]);
  },
});

// Les gestes communs, avec les libellés que voit l'utilisateur.
export async function creerProjet(page, titre) {
  await page.getByLabel('Titre *').fill(titre);
  await page.getByLabel('Nom du PM *').fill('Alice Martin');
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click();
  await expect(page.getByRole('heading', { name: titre })).toBeVisible();
}

export async function ajouterAction(page, titreProjet, intitule) {
  await page.getByRole('button', { name: `Registre RAID ${titreProjet}` }).click();
  await page.getByLabel('Type *').selectOption('Action');
  await page.getByLabel('Intitulé *').fill(intitule);
  // Deux boutons « Ajouter » dans la page : celui du registre est dans le groupe de lignes du projet.
  await carteProjet(page, titreProjet).getByRole('button', { name: 'Ajouter' }).click();
  await expect(elementDuRegistre(page, 'ACT-1')).toContainText(intitule);
}

export function carteProjet(page, titre) {
  // Un groupe de lignes par projet : la sienne, et celle du panneau quand il est ouvert.
  return page.getByRole('rowgroup').filter({ has: page.getByRole('heading', { name: titre }) });
}

// Un élément du registre, reconnu à son bouton « Modifier ACT-1 ».
export function elementDuRegistre(page, id) {
  const bouton = page.getByRole('button', { name: `Modifier ${id}`, exact: true });
  // Le registre est lui-même dans une ligne du portefeuille : la dernière trouvée est celle de l'élément.
  return page.getByRole('row').filter({ has: bouton }).last();
}
