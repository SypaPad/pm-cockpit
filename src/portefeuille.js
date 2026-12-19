// Affichage de la liste des projets.
// Le texte est toujours posé avec textContent, jamais innerHTML : un titre qui contient
// du HTML (<img onerror=…>) s'affiche tel quel et n'est jamais interprété par le navigateur.
import { formaterDate, LIBELLES_METEO } from './projets.js';

export const MESSAGE_VIDE = 'Pas de projet dans le portefeuille actuellement';

// Remplace le contenu du conteneur par la liste (ou le message d'état vide).
// Options :
// - ecartes : nombre de projets illisibles écartés au chargement (voir stockage.js) ;
// - onModifier(projet) : « rappel » appelé quand on clique sur « Modifier ».
//   L'affichage ne décide rien : il prévient l'application, qui sait quoi faire.
export function afficherPortefeuille(conteneur, projets, { ecartes = 0, onModifier } = {}) {
  const elements = [];

  if (ecartes > 0) elements.push(avertissementEcartes(ecartes));

  if (projets.length === 0) {
    elements.push(element('p', 'etat-vide', MESSAGE_VIDE));
  } else {
    const liste = element('ul', 'portefeuille');
    liste.append(...projets.map((projet) => carteProjet(projet, onModifier)));
    elements.push(liste);
  }

  conteneur.replaceChildren(...elements);
}

function carteProjet(projet, onModifier) {
  const carte = element('li', 'projet');
  carte.append(
    element('h2', 'projet-titre', projet.titre),
    element('p', 'projet-pm', `PM : ${projet.pm}`),
    element('p', 'projet-debut', `Début : ${formaterDate(projet.debut)}`),
  );
  if (projet.fin) carte.append(element('p', 'projet-fin', `Fin : ${formaterDate(projet.fin)}`));
  carte.append(element('p', `meteo meteo-${projet.meteo}`, `Météo : ${LIBELLES_METEO[projet.meteo]}`));

  if (onModifier) {
    const bouton = element('button', 'bouton-modifier', 'Modifier');
    bouton.type = 'button';
    bouton.setAttribute('aria-label', `Modifier ${projet.titre}`);
    bouton.addEventListener('click', () => onModifier(projet));
    carte.append(bouton);
  }
  return carte;
}

function avertissementEcartes(ecartes) {
  const texte =
    ecartes === 1
      ? '1 projet illisible a été écarté. Il sera définitivement supprimé au prochain enregistrement.'
      : `${ecartes} projets illisibles ont été écartés. Ils seront définitivement supprimés au prochain enregistrement.`;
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
