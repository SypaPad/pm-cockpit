// Monter aussi la version de package.json (commande : npm version X.Y.Z --no-git-tag-version).
export const VERSION = '1.0.0';

// Écrit le titre et la version dans le conteneur reçu.
// Isolée de main.js pour pouvoir être testée sans navigateur (avec jsdom).
export function afficherAccueil(conteneur) {
  const titre = document.createElement('h1');
  titre.textContent = 'PM Cockpit';

  const sousTitre = document.createElement('p');
  sousTitre.textContent = 'Suivi de projets, risques et actions';

  const version = document.createElement('p');
  version.className = 'version';
  version.textContent = `Version ${VERSION}`;

  const entete = document.createElement('header');
  entete.append(titre, sousTitre, version);
  conteneur.replaceChildren(entete);
}
