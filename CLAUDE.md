# PM Cockpit

Application web minimaliste de suivi de projets (portefeuille, météo manuelle, registre RAID, compte rendu → IA).
Projet d'apprentissage : le porteur apprend Git, les tests, le déploiement et le pilotage de Claude Code.
Données fictives uniquement. Cadrage : https://claude.ai/artifact/96Ehk4NRSyKmKHQvE2u68t

## Comportement attendu
- Toujours montrer un plan et attendre ma validation avant d'exécuter.
- Lister les hypothèses faites. Si ma demande est ambiguë, donner les interprétations possibles et me demander laquelle est la bonne.
- Signaler explicitement un point flou ou contradictoire, sans le masquer.
- Présenter deux ou trois options avec leurs compromis, en disant laquelle est la plus simple.
- Expliquer en français simple chaque concept nouveau la première fois qu'il apparaît.
- Répondre en français.

## Règles Git
- Une fonctionnalité = une issue GitHub = une branche = une pull request.
- Jamais de commit direct sur main (exception : commit initial du squelette en séance 2).
- Un commit par issue, une fois les tests verts ; le message dit pourquoi.
- Les tests passent avant toute fusion.
- Aucun secret dans le dépôt : la clé API Anthropic reste dans le navigateur, jamais dans le code ni dans un fichier exporté.

## Partage des tâches
- Claude Code seul : écrire le code et les tests, lancer les tests, proposer les messages de commit.
- Moi : décider du périmètre, valider les plans, écrire le contrat JSON et les critères d'acceptation, fusionner les pull requests.
- Relecture obligatoire par moi : tout code qui touche la clé API, l'appel à l'IA ou l'import de données.

## Pile technique
- HTML, CSS et JavaScript pur (modules ES), sans framework ni build : premier exercice, un exemple complet et très simple pour découvrir les concepts.
- Données en localStorage, export/import JSON, appel direct de l'API Anthropic par fetch, clé saisie dans le navigateur.
- Tests Vitest + jsdom, et Playwright pour les parcours de bout en bout ; GitHub Actions lance les tests puis publie le dépôt sur GitHub Pages.

## Commandes utiles
Prérequis : Node.js et npm (pour les tests) ; Python 3 (pour le serveur local). `npm` fonctionne une fois package.json créé avec le squelette.
- Installer les dépendances (une fois) : `npm install`
- Lancer le site en local : `python3 -m http.server 8000`, puis ouvrir http://localhost:8000 (un serveur est nécessaire : les modules JavaScript ne se chargent pas en file://)
- Lancer les tests une fois : `npm test` (exécute `vitest run`)
- Relancer les tests à chaque modification : `npx vitest`
- Installer le navigateur des tests de bout en bout (une fois, et après une mise à jour de Playwright) : `npx playwright install --only-shell chromium`
- Lancer les tests de bout en bout (dossier `e2e/`, vrai navigateur, API simulée) : `npm run test:e2e`
