// Zone « Compte rendu » d'un projet : saisie, attente, puis propositions en lecture seule et coût.
// Une zone par projet : la saisie et le résultat restent attachés au bon projet.
// Le texte est toujours posé avec textContent : du HTML dans un compte rendu ou une réponse reste du texte.
import { resumerCout } from './cout-ia.js';
import { formaterDate } from './projets.js';
import { LIBELLES_STATUT, LIBELLES_TYPE } from './raid.js';

export const MESSAGE_SANS_CLE = 'Aucune clé API enregistrée : l’ajouter dans les Réglages avant de lancer une analyse.';
export const MESSAGE_ATTENTE = 'Analyse en cours…';
export const MESSAGE_AUCUNE_PROPOSITION = 'Aucune proposition';

// onAnalyser({ texte, date }) : bouton « Analyser » ; onReglages() : bouton « Ouvrir les réglages ».
export function creerEcranCompteRendu({ onAnalyser, onReglages }) {
  const panneau = element('section', 'compte-rendu');

  const champDate = document.createElement('input');
  champDate.type = 'date';
  champDate.id = 'champ-date-compte-rendu';
  const champTexte = document.createElement('textarea');
  champTexte.id = 'champ-compte-rendu';
  champTexte.rows = 10;

  const boutonAnalyser = element('button', 'bouton-analyser', 'Analyser');
  boutonAnalyser.type = 'submit';
  const boutonReglages = element('button', 'bouton-ouvrir-reglages', 'Ouvrir les réglages');
  boutonReglages.type = 'button';
  boutonReglages.hidden = true;
  const actions = element('div', 'actions');
  actions.append(boutonAnalyser, boutonReglages);

  const erreurs = element('div', 'erreurs-compte-rendu');
  erreurs.setAttribute('role', 'alert');
  const etat = element('p', 'etat-compte-rendu');
  etat.setAttribute('role', 'status');
  const cout = element('p', 'cout');
  const resultat = element('div', 'resultat-compte-rendu');

  const formulaire = element('form', 'formulaire-compte-rendu');
  formulaire.append(
    ligne(champDate, 'Date du compte rendu *'),
    ligne(champTexte, 'Texte du compte rendu *'),
    element('p', 'mention', 'Données fictives uniquement : le texte et les éléments non clos du registre sont envoyés à Anthropic.'),
    erreurs,
    actions,
  );
  panneau.append(element('h3', 'compte-rendu-titre', 'Compte rendu'), formulaire, etat, cout, resultat);

  let enCours = false;
  formulaire.addEventListener('submit', (evenement) => {
    evenement.preventDefault();
    if (enCours) return; // chaque envoi est payant : jamais deux à la fois
    onAnalyser({ texte: champTexte.value, date: champDate.value });
  });
  boutonReglages.addEventListener('click', () => onReglages());

  function changerEtat(nouveau) {
    enCours = nouveau;
    boutonAnalyser.disabled = nouveau;
    etat.textContent = nouveau ? MESSAGE_ATTENTE : '';
  }

  function afficherErreurs(messages, { reglages = false } = {}) {
    erreurs.replaceChildren(...messages.map((message) => element('p', '', message)));
    boutonReglages.hidden = !reglages;
  }

  return {
    element: panneau,
    afficherErreurs,

    // Début d'un appel : le résultat précédent disparaît, la saisie reste.
    demarrer() {
      afficherErreurs([]);
      cout.textContent = '';
      resultat.replaceChildren();
      changerEtat(true);
    },

    // Fin d'un appel. analyse : { propositions, refusees, erreur, cout } ;
    // elements : le registre, pour montrer l'intitulé des éléments visés.
    terminer(analyse, elements) {
      changerEtat(false);
      if (analyse.cout) cout.textContent = resumerCout(analyse.cout);
      if (analyse.erreur) {
        afficherErreurs([analyse.erreur]);
        return;
      }
      const { propositions, refusees } = analyse;
      if (propositions.length + refusees.length === 0) etat.textContent = MESSAGE_AUCUNE_PROPOSITION;
      if (propositions.length > 0) {
        resultat.append(titre('Propositions'), liste(propositions.map((p) => carteProposition(p, elements))));
      }
      if (refusees.length > 0) {
        resultat.append(titre('Refusées par le contrôle'), liste(refusees.map(carteRefusee)));
      }
    },
  };
}

function carteProposition(proposition, elements) {
  const { operation, id, type, intitule, porteur, echeance, statut, extrait } = proposition;
  const vise = elements.find((candidat) => candidat.id === id);
  const entetes = {
    creer: `Créer · ${LIBELLES_TYPE[type]}`,
    mettre_a_jour: `Mettre à jour ${id} · ${vise?.intitule}`,
    clore: `Clore ${id} · ${vise?.intitule}`,
  };

  const carte = element('li', 'proposition');
  carte.append(element('p', 'proposition-entete', entetes[operation]));
  const valeurs = [
    ['Intitulé', intitule],
    ['Porteur', porteur],
    ['Échéance', echeance && formaterDate(echeance)],
    ['Statut', statut && LIBELLES_STATUT[statut]],
  ];
  for (const [libelle, valeur] of valeurs) {
    if (valeur) carte.append(element('p', '', `${libelle} : ${valeur}`));
  }
  carte.append(element('p', 'proposition-extrait', `« ${extrait} »`));
  return carte;
}

// La proposition refusée peut avoir n'importe quelle forme : on n'en montre que des textes.
function carteRefusee({ proposition, motif }) {
  const carte = element('li', 'proposition-refusee');
  carte.append(element('p', 'proposition-entete', motif));
  for (const champ of ['intitule', 'extrait']) {
    if (typeof proposition?.[champ] === 'string') carte.append(element('p', 'proposition-extrait', `« ${proposition[champ]} »`));
  }
  return carte;
}

function titre(texte) {
  return element('h4', 'propositions-titre', texte);
}

function liste(cartes) {
  const el = element('ul', 'propositions');
  el.append(...cartes);
  return el;
}

// Un champ avec son étiquette, reliée par « for ».
function ligne(champ, libelle) {
  const conteneur = element('div', 'champ-compte-rendu');
  const etiquette = element('label', '', libelle);
  etiquette.htmlFor = champ.id;
  conteneur.append(etiquette, champ);
  return conteneur;
}

function element(balise, classe, texte = '') {
  const el = document.createElement(balise);
  if (classe) el.className = classe;
  el.textContent = texte;
  return el;
}
