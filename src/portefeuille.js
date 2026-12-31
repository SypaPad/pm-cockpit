// Affichage de la liste des projets.
// Le texte est toujours posé avec textContent, jamais innerHTML : un titre qui contient
// du HTML (<img onerror=…>) s'affiche tel quel et n'est jamais interprété par le navigateur.
import { formaterDate, LIBELLES_METEO } from './projets.js';

export const MESSAGE_VIDE = 'Pas de projet dans le portefeuille actuellement';
export const MESSAGE_AUCUN_RESULTAT = 'Aucun projet ne correspond aux filtres';

// Remplace le contenu du conteneur par la liste (ou le message d'état vide).
// Options :
// - ecartes : nombre de projets illisibles écartés au chargement (voir stockage.js) ;
// - messageVide : texte affiché si la liste est vide (par défaut MESSAGE_VIDE ;
//   l'application passe MESSAGE_AUCUN_RESULTAT quand ce sont les filtres qui ont tout masqué) ;
// - onModifier(projet), onSupprimer(projet), onRegistre(projet), onCompteRendu(projet) : « rappels » appelés au clic
//   sur les boutons de la carte. L'affichage ne décide rien : il prévient l'application, qui sait quoi faire.
// - panneau : { idProjet, element, genre } = panneau ouvert, placé sous la carte de ce projet ;
//   genre = 'registre' (par défaut) ou 'compte-rendu'.
//   C'est toujours le même élément de la page qui est déplacé : la saisie en cours y est gardée.
// - indicateurs(projet) → { actionsEnRetard, risquesHauts } : l'application les calcule, la carte les affiche.
export function afficherPortefeuille(
  conteneur,
  projets,
  { ecartes = 0, messageVide = MESSAGE_VIDE, onModifier, onSupprimer, onRegistre, onCompteRendu, panneau = null, indicateurs = null } = {},
) {
  const elements = [];

  if (ecartes > 0) elements.push(avertissementEcartes(ecartes));

  if (projets.length === 0) {
    elements.push(element('p', 'etat-vide', messageVide));
  } else {
    const liste = element('ul', 'portefeuille');
    liste.append(
      ...projets.map((projet) =>
        carteProjet(projet, { onModifier, onSupprimer, onRegistre, onCompteRendu, panneau, indicateurs }),
      ),
    );
    elements.push(liste);
  }

  conteneur.replaceChildren(...elements);
}

function carteProjet(projet, { onModifier, onSupprimer, onRegistre, onCompteRendu, panneau, indicateurs }) {
  const carte = element('li', 'projet');
  carte.append(
    element('h2', 'projet-titre', projet.titre),
    element('p', 'projet-pm', `PM : ${projet.pm}`),
    element('p', 'projet-debut', `Début : ${formaterDate(projet.debut)}`),
  );
  if (projet.fin) carte.append(element('p', 'projet-fin', `Fin : ${formaterDate(projet.fin)}`));
  carte.append(element('p', `meteo meteo-${projet.meteo}`, `Météo : ${LIBELLES_METEO[projet.meteo]}`));
  if (indicateurs) {
    const { actionsEnRetard, risquesHauts } = indicateurs(projet);
    carte.append(
      element('p', 'projet-indicateurs', `Actions en retard : ${actionsEnRetard} · Risques hauts : ${risquesHauts}`),
    );
  }

  const boutons = [];
  if (onModifier) boutons.push(boutonCarte('Modifier', 'bouton-modifier', projet, onModifier));
  const ouvert = panneau?.idProjet === projet.id;
  const genreOuvert = ouvert ? (panneau.genre ?? 'registre') : null;
  // aria-expanded dit aux lecteurs d'écran si le panneau commandé par ce bouton est ouvert.
  if (onRegistre) {
    const bouton = boutonCarte('Registre RAID', 'bouton-registre', projet, onRegistre);
    bouton.setAttribute('aria-expanded', String(genreOuvert === 'registre'));
    boutons.push(bouton);
  }
  if (onCompteRendu) {
    const bouton = boutonCarte('Compte rendu', 'bouton-compte-rendu', projet, onCompteRendu);
    bouton.setAttribute('aria-expanded', String(genreOuvert === 'compte-rendu'));
    boutons.push(bouton);
  }
  if (onSupprimer) boutons.push(boutonCarte('Supprimer', 'bouton-supprimer', projet, onSupprimer));
  if (boutons.length > 0) {
    const actions = element('div', 'actions-projet');
    actions.append(...boutons);
    carte.append(actions);
  }
  if (ouvert) carte.append(panneau.element);
  return carte;
}

// L'aria-label (« Supprimer Migration CRM ») dit aux lecteurs d'écran quel projet est visé.
function boutonCarte(libelle, classe, projet, rappel) {
  const bouton = element('button', classe, libelle);
  bouton.type = 'button';
  bouton.setAttribute('aria-label', `${libelle} ${projet.titre}`);
  bouton.addEventListener('click', () => rappel(projet));
  return bouton;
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
