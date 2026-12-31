import { ajouterAction, creerProjet, elementDuRegistre, expect, test } from './base.js';

test('parcours 1 : un projet et son action sont toujours là après un rechargement', async ({ page }) => {
  await creerProjet(page, 'Héliodore');
  await ajouterAction(page, 'Héliodore', 'Envoyer la matrice des flux');

  await page.reload();

  await page.getByRole('button', { name: 'Registre RAID Héliodore' }).click();
  await expect(elementDuRegistre(page, 'ACT-1')).toContainText('Envoyer la matrice des flux');
});
