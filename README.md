# PM Cockpit

Application web minimaliste pour suivre ses projets : portefeuille, météo, registre RAID (risques, actions, problèmes, décisions) et analyse de comptes rendus par l'IA.

**Site en ligne : https://sypapad.github.io/pm-cockpit/**

C'est un projet d'apprentissage (Git, tests, déploiement, pilotage de Claude Code) : **données fictives uniquement**.

## Ce que fait l'outil
- **Portefeuille** : un tableau des projets avec leur météo, les actions en retard et les risques hauts, à trier et à filtrer.
- **Registre RAID** : les éléments de chaque projet, avec porteur, échéance, criticité des risques et historique.
- **Compte rendu** : l'IA propose des éléments à créer, modifier ou clore ; rien n'entre dans le registre sans validation.
- **Sauvegarde** : export et import de toutes les données dans un fichier JSON, sans la clé API.

## Limites connues
- Les données et la clé API Anthropic restent dans le navigateur : usage personnel, et penser à exporter ses données.
- L'analyse d'un compte rendu demande sa propre clé API. Son texte est alors envoyé à l'API d'Anthropic.
- L'IA peut oublier un élément : toujours relire ses propositions.

## Lancer le site en local
Prérequis : Python 3, et Node.js pour les tests.

```bash
python3 -m http.server 8000
```

Puis ouvrir http://localhost:8000.

## Lancer les tests
```bash
npm install
npm test
npx playwright install --only-shell chromium
npm run test:e2e
```

La troisième commande installe le navigateur des tests de bout en bout, une seule fois.

## Technique
HTML, CSS et JavaScript pur, sans framework ni étape de construction. GitHub Actions lance les tests, puis publie le site sur GitHub Pages.
