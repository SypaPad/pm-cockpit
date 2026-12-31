// Affichage du portefeuille : un tableau, une ligne par projet.
// Le texte est toujours posé avec textContent, jamais innerHTML : un titre qui contient
// du HTML (<img onerror=…>) s'affiche tel quel et n'est jamais interprété par le navigateur.
import { formaterDate, LIBELLES_METEO } from './projets.js';

export const MESSAGE_VIDE = 'Pas de projet dans le portefeuille actuellement';
export const MESSAGE_AUCUN_RESULTAT = 'Aucun projet ne correspond aux filtres';

const COLONNES = ['Projet', 'PM', 'Début', 'Fin', 'Météo', 'Actions en retard', 'Risques hauts', 'Actions'];
const ABSENT = '—';

// Remplace le contenu du conteneur par le tableau (ou le message d'état vide).
// Options :
// - ecartes : nombre de projets illisibles écartés au chargement (voir stockage.js) ;
// - messageVide : texte affiché si la liste est vide (par défaut MESSAGE_VIDE ;
//   l'application passe MESSAGE_AUCUN_RESULTAT quand ce sont les filtres qui ont tout masqué) ;
// - onModifier(projet), onSupprimer(projet), onRegistre(projet), onCompteRendu(projet) : « rappels » appelés au clic
//   sur les boutons de la ligne. L'affichage ne décide rien : il prévient l'application, qui sait quoi faire.
// - panneau : { idProjet, element, genre } = panneau ouvert, placé sous la ligne de ce projet ;
//   genre = 'registre' (par défaut) ou 'compte-rendu'.
//   C'est toujours le même élément de la page qui est déplacé : la saisie en cours y est gardée.
// - indicateurs(projet) → { actionsEnRetard, risquesHauts } : l'application les calcule, le tableau les affiche.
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
    const tableau = element('table', 'portefeuille');
    tableau.append(
      titresDeColonnes(),
      ...projets.map((projet) =>
        groupeProjet(projet, { onModifier, onSupprimer, onRegistre, onCompteRendu, panneau, indicateurs }),
      ),
    );
    elements.push(tableau);
  }

  conteneur.replaceChildren(...elements);
}

function titresDeColonnes() {
  const ligne = document.createElement('tr');
  for (const colonne of COLONNES) {
    const titre = element('th', '', colonne);
    titre.scope = 'col';
    ligne.append(titre);
  }
  const entete = document.createElement('thead');
  entete.append(ligne);
  return entete;
}

// Un <tbody> par projet : sa ligne, puis celle du panneau quand il est ouvert.
function groupeProjet(projet, { onModifier, onSupprimer, onRegistre, onCompteRendu, panneau, indicateurs }) {
  const { actionsEnRetard = null, risquesHauts = null } = indicateurs?.(projet) ?? {};
  const titre = element('th', '');
  titre.scope = 'row';
  titre.append(element('h2', 'projet-titre', projet.titre));
  const meteo = element('td', '');
  meteo.append(element('span', `meteo meteo-${projet.meteo}`, LIBELLES_METEO[projet.meteo]));
  const actions = element('td', '');

  const cases = [
    titre,
    element('td', 'projet-pm', projet.pm),
    element('td', 'projet-debut', formaterDate(projet.debut)),
    element('td', 'projet-fin', formaterDate(projet.fin) || ABSENT),
    meteo,
    caseNombre('projet-retards', actionsEnRetard),
    caseNombre('projet-risques', risquesHauts),
    actions,
  ];
  // Sur téléphone, les titres de colonnes sont cachés : style.css affiche ce libellé devant chaque valeur.
  cases.forEach((uneCase, position) => { uneCase.dataset.libelle = COLONNES[position]; });
  const ligne = document.createElement('tr');
  ligne.append(...cases);
  const groupe = element('tbody', 'projet');
  groupe.append(ligne);

  const boutons = [];
  if (onModifier) boutons.push(boutonLigne('Modifier', 'bouton-modifier', projet, onModifier));
  const ouvert = panneau?.idProjet === projet.id;
  const genreOuvert = ouvert ? (panneau.genre ?? 'registre') : null;
  // aria-expanded dit aux lecteurs d'écran si le panneau commandé par ce bouton est ouvert.
  if (onRegistre) {
    const bouton = boutonLigne('Registre RAID', 'bouton-registre', projet, onRegistre);
    bouton.setAttribute('aria-expanded', String(genreOuvert === 'registre'));
    boutons.push(bouton);
  }
  if (onCompteRendu) {
    const bouton = boutonLigne('Compte rendu', 'bouton-compte-rendu', projet, onCompteRendu);
    bouton.setAttribute('aria-expanded', String(genreOuvert === 'compte-rendu'));
    boutons.push(bouton);
  }
  if (onSupprimer) boutons.push(boutonLigne('Supprimer', 'bouton-supprimer', projet, onSupprimer));
  if (boutons.length > 0) {
    const zoneBoutons = element('div', 'actions-projet');
    zoneBoutons.append(...boutons);
    actions.append(zoneBoutons);
  }
  if (ouvert) groupe.append(lignePanneau(panneau.element));
  return groupe;
}

function lignePanneau(panneau) {
  const uneCase = element('td', '');
  uneCase.colSpan = COLONNES.length; // toute la largeur du tableau
  uneCase.append(panneau);
  const ligne = element('tr', 'ligne-panneau');
  ligne.append(uneCase);
  return ligne;
}

// nombre = null : pas de calcul fourni.
function caseNombre(classe, nombre) {
  return element('td', nombre > 0 ? `${classe} a-signaler` : classe, nombre === null ? ABSENT : String(nombre));
}

// L'aria-label (« Supprimer Migration CRM ») dit aux lecteurs d'écran quel projet est visé.
function boutonLigne(libelle, classe, projet, rappel) {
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

// Crée un élément avec sa classe CSS (facultative) et son texte.
function element(balise, classe, texte = '') {
  const el = document.createElement(balise);
  if (classe) el.className = classe;
  el.textContent = texte;
  return el;
}
