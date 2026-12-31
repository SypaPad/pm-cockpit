import { ajouterAction, creerProjet, elementDuRegistre, expect, test } from './base.js';

test('parcours 3 : les données exportées puis supprimées reviennent à l’import', async ({ page }) => {
  await creerProjet(page, 'Héliodore');
  await ajouterAction(page, 'Héliodore', 'Envoyer la matrice des flux');

  await page.getByRole('button', { name: 'Réglages' }).click();
  const attenteTelechargement = page.waitForEvent('download'); // écouté avant le clic, pour ne pas le rater
  await page.getByRole('button', { name: 'Exporter' }).click();
  const telechargement = await attenteTelechargement;
  expect(telechargement.suggestedFilename()).toMatch(/^pm-cockpit-\d{4}-\d{2}-\d{2}\.json$/);
  const fichier = await telechargement.path();
  await page.getByRole('button', { name: 'Retour au portefeuille' }).click();

  page.once('dialog', (boite) => boite.accept()); // « Supprimer le projet… ? » : OK
  await page.getByRole('button', { name: 'Supprimer Héliodore' }).click();
  await expect(page.getByRole('heading', { name: 'Héliodore' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Réglages' }).click();
  const attenteChoix = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Importer' }).click();
  await (await attenteChoix).setFiles(fichier);
  await expect(page.getByText('seront remplacés par 1 projet, 1 élément, 0 compte rendu.')).toBeVisible();
  await page.getByRole('button', { name: 'Confirmer' }).click();
  await expect(page.getByText('Données importées.')).toBeVisible();

  await page.getByRole('button', { name: 'Retour au portefeuille' }).click();
  await page.getByRole('button', { name: 'Registre RAID Héliodore' }).click();
  await expect(elementDuRegistre(page, 'ACT-1')).toContainText('Envoyer la matrice des flux');
});
