import { creerProjet, elementDuRegistre, expect, test } from './base.js';

const CLE_FACTICE = 'cle-de-test';
const TEXTE = 'Action : S. Roux envoie la matrice des flux réseau au fournisseur avant le 20 janvier.';

// Ce que l'API renverrait, dans la forme du contrat (src/contrat-ia.js).
const REPONSE = {
  stop_reason: 'end_turn',
  content: [{
    type: 'text',
    text: JSON.stringify({
      propositions: [{
        operation: 'creer', id: null, type: 'action', extrait: TEXTE, intitule: 'Envoyer la matrice des flux',
        porteur: 'S. Roux', echeance: '2027-01-20', statut: 'ouvert',
      }],
    }),
  }],
  usage: { input_tokens: 1000, output_tokens: 200 },
};

test('parcours 2 : une proposition de l’IA acceptée arrive dans le registre', async ({ page }) => {
  const demandes = [];
  await page.route('https://api.anthropic.com/**', (route) => {
    demandes.push(route.request());
    return route.fulfill({ json: REPONSE });
  });

  await creerProjet(page, 'Héliodore');
  await page.getByRole('button', { name: 'Réglages' }).click();
  await page.getByLabel('Clé API Anthropic').fill(CLE_FACTICE);
  await page.getByRole('button', { name: 'Enregistrer la clé' }).click();
  await expect(page.getByText('Clé enregistrée')).toBeVisible();
  await page.getByRole('button', { name: 'Retour au portefeuille' }).click();

  await page.getByRole('button', { name: 'Compte rendu Héliodore' }).click();
  await page.getByLabel('Date du compte rendu *').fill('2027-01-05');
  await page.getByLabel('Texte du compte rendu *').fill(TEXTE);
  await page.getByRole('button', { name: 'Analyser' }).click();
  await page.getByRole('button', { name: /^Accepter/ }).click();
  await expect(page.getByRole('button', { name: /^Accepter/ })).toBeHidden();

  await page.getByRole('button', { name: 'Registre RAID Héliodore' }).click();
  const action = elementDuRegistre(page, 'ACT-1');
  await expect(action).toContainText('Envoyer la matrice des flux');
  await expect(action).toContainText('Porteur : S. Roux');
  await expect(action).toContainText('Échéance : 20/01/2027');
  await expect(action).toContainText('Source : IA validée');

  // Un seul appel, intercepté, avec la clé factice.
  expect(demandes).toHaveLength(1);
  expect(demandes[0].headers()['x-api-key']).toBe(CLE_FACTICE);
});
