// Panneau du registre RAID d'un projet : la liste de ses éléments et un formulaire d'ajout ou de modification.
// Comme le formulaire des projets, il ne décide rien : il montre, lit les champs, et prévient l'application.
// Le texte est toujours posé avec textContent, jamais innerHTML : du HTML saisi reste du texte.
// Il n'y a volontairement pas de bouton « Supprimer » : un élément se clôt, il ne disparaît pas.
import { formaterDate } from './projets.js';
import { LIBELLES_STATUT, LIBELLES_TYPE, STATUTS, TYPES, texteHistorique } from './raid.js';

export const MESSAGE_REGISTRE_VIDE = 'Aucun élément dans le registre';

// onValider(donnees, idElement) : idElement = null en ajout, l'id de l'élément en modification.
// onClore(element) : bouton « Clore » d'un élément.
export function creerRegistreRaid({ onValider, onClore }) {
  const panneau = element('section', 'registre-raid');
  const contenu = element('div', 'registre-contenu');

  const formulaire = element('form', 'formulaire-raid');
  const entete = element('h4', 'formulaire-raid-titre');
  const champs = {
    type: liste('type', [['', 'Choisir un type'], ...TYPES.map((type) => [type, LIBELLES_TYPE[type]])]),
    intitule: saisie('intitule', 'text'),
    porteur: saisie('porteur', 'text'),
    echeance: saisie('echeance', 'date'),
    statut: liste('statut', STATUTS.map((statut) => [statut, LIBELLES_STATUT[statut]])),
  };
  const ligneStatut = ligne(champs.statut, 'Statut');

  const erreurs = element('div', 'erreurs-raid');
  erreurs.setAttribute('role', 'alert');

  const boutonValider = element('button', 'bouton-valider-raid');
  boutonValider.type = 'submit';
  const boutonAnnuler = element('button', 'bouton-annuler-raid', 'Annuler');
  boutonAnnuler.type = 'button';
  const actions = element('div', 'actions-raid');
  actions.append(boutonValider, boutonAnnuler);

  formulaire.append(
    entete,
    element('p', 'mention', '* champ obligatoire'),
    ligne(champs.type, 'Type *'),
    ligne(champs.intitule, 'Intitulé *'),
    ligne(champs.porteur, 'Porteur'),
    ligne(champs.echeance, 'Échéance'),
    ligneStatut,
    erreurs,
    actions,
  );
  panneau.append(element('h3', 'registre-titre', 'Registre RAID'), contenu, formulaire);

  let idEnModification = null; // null = mode ajout

  formulaire.addEventListener('submit', (evenement) => {
    evenement.preventDefault(); // sinon le navigateur rechargerait la page
    onValider(lire(), idEnModification);
  });
  boutonAnnuler.addEventListener('click', () => passerEnAjout());

  function lire() {
    return {
      type: champs.type.value,
      intitule: champs.intitule.value,
      porteur: champs.porteur.value,
      echeance: champs.echeance.value || null,
      statut: champs.statut.value,
    };
  }

  function remplir(el) {
    champs.type.value = el.type;
    champs.intitule.value = el.intitule;
    champs.porteur.value = el.porteur;
    champs.echeance.value = el.echeance ?? '';
    champs.statut.value = el.statut;
  }

  function afficherErreurs(messages) {
    erreurs.replaceChildren(...messages.map((message) => element('p', '', message)));
  }

  // En ajout, le statut est caché (un élément est toujours créé Ouvert) et le type est à choisir.
  function passerEnAjout() {
    idEnModification = null;
    remplir({ type: '', intitule: '', porteur: '', echeance: null, statut: 'ouvert' });
    entete.textContent = 'Nouvel élément';
    boutonValider.textContent = 'Ajouter';
    boutonAnnuler.hidden = true;
    champs.type.disabled = false;
    ligneStatut.hidden = true;
    afficherErreurs([]);
  }

  // En modification, le type est grisé : il ne change plus après la création (l'id en dépend).
  function passerEnModification(el) {
    idEnModification = el.id;
    remplir(el);
    entete.textContent = `Modifier ${el.id}`;
    boutonValider.textContent = 'Enregistrer les modifications';
    boutonAnnuler.hidden = false;
    champs.type.disabled = true;
    ligneStatut.hidden = false;
    afficherErreurs([]);
    champs.intitule.focus();
  }

  // Ne remplace que la liste : la saisie en cours dans le formulaire est gardée.
  function afficherElements(elements) {
    if (elements.length === 0) {
      contenu.replaceChildren(element('p', 'registre-vide', MESSAGE_REGISTRE_VIDE));
      return;
    }
    const listeElements = element('ul', 'liste-raid');
    listeElements.append(...elements.map((el) => carteElement(el, { onModifier: passerEnModification, onClore })));
    contenu.replaceChildren(listeElements);
  }

  return {
    element: panneau,
    afficherErreurs,
    afficherElements,
    passerEnAjout,

    // Appelé à l'ouverture du registre d'un projet : liste à jour et formulaire remis en ajout.
    ouvrir(elements) {
      afficherElements(elements);
      passerEnAjout();
    },
  };
}

function carteElement(el, { onModifier, onClore }) {
  const carte = element('li', `element-raid statut-${el.statut}`);
  carte.append(
    element('p', 'element-raid-entete', `${el.id} · ${LIBELLES_TYPE[el.type]} · ${LIBELLES_STATUT[el.statut]}`),
    element('p', 'element-raid-intitule', el.intitule),
  );
  if (el.porteur) carte.append(element('p', 'element-raid-porteur', `Porteur : ${el.porteur}`));
  if (el.echeance) carte.append(element('p', 'element-raid-echeance', `Échéance : ${formaterDate(el.echeance)}`));
  carte.append(element('p', 'element-raid-source', `Source : ${el.source}`));

  const historique = element('ul', 'element-raid-historique');
  historique.append(...el.historique.map((ligneHistorique) => element('li', '', texteHistorique(ligneHistorique))));
  carte.append(historique);

  const boutons = element('div', 'actions-element');
  boutons.append(bouton('Modifier', 'bouton-modifier-element', el, onModifier));
  if (el.statut !== 'clos') boutons.append(bouton('Clore', 'bouton-clore', el, onClore));
  carte.append(boutons);
  return carte;
}

// L'aria-label (« Clore ACT-1 ») dit aux lecteurs d'écran quel élément est visé.
function bouton(libelle, classe, el, rappel) {
  const b = element('button', classe, libelle);
  b.type = 'button';
  b.setAttribute('aria-label', `${libelle} ${el.id}`);
  b.addEventListener('click', () => rappel(el));
  return b;
}

// Les ids raid-… sont uniques dans la page : un seul registre est ouvert à la fois.
function saisie(nom, type) {
  const champ = document.createElement('input');
  champ.type = type;
  champ.id = `raid-${nom}`;
  champ.name = nom;
  return champ;
}

function liste(nom, valeurs) {
  const select = document.createElement('select');
  select.id = `raid-${nom}`;
  select.name = nom;
  for (const [valeur, libelle] of valeurs) {
    const option = element('option', '', libelle);
    option.value = valeur;
    select.append(option);
  }
  return select;
}

function ligne(champ, libelle) {
  const conteneur = element('div', 'champ-raid');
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
