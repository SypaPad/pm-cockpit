// Zone « Compte rendu » d'un projet : saisie, attente, coût, puis les comptes rendus gardés et leurs propositions.
// Une zone par projet : la saisie et le résultat restent attachés au bon projet.
// Le texte est toujours posé avec textContent : du HTML dans un compte rendu ou une réponse reste du texte.
import { creerCarteProposition } from './carte-proposition.js';
import { resumerCout } from './cout-ia.js';
import { formaterDate } from './projets.js';

export const MESSAGE_SANS_CLE = 'Aucune clé API enregistrée : l’ajouter dans les Réglages avant de lancer une analyse.';
export const MESSAGE_ATTENTE = 'Analyse en cours…';
export const MESSAGE_AUCUNE_PROPOSITION = 'Aucune proposition';
export const MESSAGE_NON_GARDE =
  'Ce compte rendu n’a pas pu être enregistré : il disparaîtra au prochain chargement de la page.';

// onAnalyser({ texte, date }) : bouton « Analyser » ; onReglages() : bouton « Ouvrir les réglages ».
// onAccepter(idCompteRendu, position, corrections), onRejeter(idCompteRendu, position) : renvoient les messages d'erreur.
export function creerEcranCompteRendu({ onAnalyser, onReglages, onAccepter, onRejeter }) {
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

  const blocs = new Map(); // id du compte rendu → son bloc à l'écran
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

    // Début d'un appel : la saisie et les comptes rendus déjà gardés restent.
    demarrer() {
      afficherErreurs([]);
      cout.textContent = '';
      changerEtat(true);
    },

    // Fin d'un appel. bilan : { erreur, cout, vide, garde } ; vide = aucune proposition reçue ;
    // garde = le compte rendu est enregistré, la saisie peut donc être vidée.
    terminer(bilan) {
      changerEtat(false);
      if (bilan.cout) cout.textContent = resumerCout(bilan.cout);
      if (bilan.erreur) return afficherErreurs([bilan.erreur]);
      if (bilan.vide) etat.textContent = MESSAGE_AUCUNE_PROPOSITION;
      if (bilan.garde) formulaire.reset();
      else afficherErreurs([MESSAGE_NON_GARDE]);
    },

    // comptesRendus : déjà triés ; elements : le registre, pour montrer les éléments visés.
    // Les blocs déjà affichés sont réutilisés : une correction en cours n'est pas perdue.
    afficher(comptesRendus, elements) {
      for (const compteRendu of comptesRendus) {
        if (!blocs.has(compteRendu.id)) blocs.set(compteRendu.id, creerBloc(compteRendu, { onAccepter, onRejeter }));
        blocs.get(compteRendu.id).afficher(compteRendu, elements);
      }
      resultat.replaceChildren(...comptesRendus.map(({ id }) => blocs.get(id).element));
    },
  };
}

// Un compte rendu gardé, repliable ; ouvert au départ s'il reste des propositions à traiter.
function creerBloc(compteRendu, { onAccepter, onRejeter }) {
  const bloc = element('details', 'compte-rendu-garde');
  bloc.open = nombreEnAttente(compteRendu) > 0;
  const entete = element('summary', '');
  const texte = element('details', 'compte-rendu-texte');
  texte.append(element('summary', '', 'Texte du compte rendu'), element('p', '', compteRendu.texte));
  bloc.append(entete, texte);

  const cartes = []; // [position dans le compte rendu, carte]
  const refusees = [];
  compteRendu.propositions.forEach((entree, position) => {
    if (entree.sort === 'refusee') return refusees.push(carteRefusee(entree));
    const carte = creerCarteProposition({
      cle: `${compteRendu.id}-${position}`,
      proposition: entree.proposition,
      onAccepter: (corrections) => onAccepter(compteRendu.id, position, corrections),
      onRejeter: () => onRejeter(compteRendu.id, position),
    });
    cartes.push([position, carte]);
  });
  if (cartes.length > 0) bloc.append(titre('Propositions'), liste(cartes.map(([, carte]) => carte.element)));
  if (refusees.length > 0) bloc.append(titre('Refusées par le contrôle'), liste(refusees));

  return {
    element: bloc,
    afficher(aJour, elements) {
      entete.textContent = resumer(aJour);
      for (const [position, carte] of cartes) carte.afficher(aJour.propositions[position], elements);
    },
  };
}

const nombreEnAttente = ({ propositions }) => propositions.filter(({ sort }) => sort === 'en-attente').length;

// 'Compte rendu du 05/01/2027 · 4 propositions, 2 en attente'
function resumer(compteRendu) {
  const total = compteRendu.propositions.length;
  const attente = nombreEnAttente(compteRendu);
  const propositions = total === 0 ? 'aucune proposition' : `${total} proposition${total > 1 ? 's' : ''}`;
  return `Compte rendu du ${formaterDate(compteRendu.date)} · ${propositions}${attente > 0 ? `, ${attente} en attente` : ''}`;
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
