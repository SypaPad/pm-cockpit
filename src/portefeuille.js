// Affichage de la liste des projets.
// Le texte est toujours posé avec textContent, jamais innerHTML : un titre qui contient
// du HTML (<img onerror=…>) s'affiche tel quel et n'est jamais interprété par le navigateur.
import { formaterDate } from './projets.js';

const LIBELLES_METEO = { vert: 'Vert', orange: 'Orange', rouge: 'Rouge' };

export const MESSAGE_VIDE = 'Pas de projet dans le portefeuille actuellement';

// Remplace le contenu du conteneur par la liste (ou le message d'état vide).
// ecartes : nombre de projets illisibles écartés au chargement (voir stockage.js).
export function afficherPortefeuille(conteneur, projets, ecartes = 0) {
  const elements = [];

  if (ecartes > 0) elements.push(avertissementEcartes(ecartes));

  if (projets.length === 0) {
    elements.push(element('p', 'etat-vide', MESSAGE_VIDE));
  } else {
    const liste = element('ul', 'portefeuille');
    liste.append(...projets.map(carteProjet));
    elements.push(liste);
  }

  conteneur.replaceChildren(...elements);
}

function carteProjet(projet) {
  const carte = element('li', 'projet');
  carte.append(
    element('h2', 'projet-titre', projet.titre),
    element('p', 'projet-pm', `PM : ${projet.pm}`),
    element('p', 'projet-debut', `Début : ${formaterDate(projet.debut)}`),
  );
  if (projet.fin) carte.append(element('p', 'projet-fin', `Fin : ${formaterDate(projet.fin)}`));
  carte.append(element('p', `meteo meteo-${projet.meteo}`, `Météo : ${LIBELLES_METEO[projet.meteo]}`));
  return carte;
}

function avertissementEcartes(ecartes) {
  const texte =
    ecartes === 1
      ? '1 projet illisible a été écarté.'
      : `${ecartes} projets illisibles ont été écartés.`;
  const message = element('p', 'avertissement', texte);
  message.setAttribute('role', 'status');
  return message;
}

// Crée un élément avec sa classe CSS et son texte.
function element(balise, classe, texte = '') {
  const el = document.createElement(balise);
  el.className = classe;
  el.textContent = texte;
  return el;
}
