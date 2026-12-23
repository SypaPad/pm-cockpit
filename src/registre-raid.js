// Panneau du registre RAID d'un projet : la liste de ses éléments et un formulaire d'ajout ou de modification.
// Comme le formulaire des projets, il ne décide rien : il montre, lit les champs, et prévient l'application.
// Le texte est toujours posé avec textContent, jamais innerHTML : du HTML saisi reste du texte.
// Il n'y a volontairement pas de bouton « Supprimer » : un élément se clôt, il ne disparaît pas.
import { formaterDate } from './projets.js';
import {
  criticite,
  filtrerElements,
  LIBELLES_STATUT,
  LIBELLES_TYPE,
  listePorteurs,
  NOTES,
  STATUTS,
  TYPES,
  texteHistorique,
} from './raid.js';

export const MESSAGE_REGISTRE_VIDE = 'Aucun élément dans le registre';
export const MESSAGE_AUCUN_ELEMENT = 'Aucun élément ne correspond aux filtres';

// onValider(donnees, idElement) : idElement = null en ajout, l'id de l'élément en modification.
// onClore(element) : bouton « Clore » d'un élément.
export function creerRegistreRaid({ onValider, onClore }) {
  const panneau = element('section', 'registre-raid');
  const contenu = element('div', 'registre-contenu');

  // Filtres : ils ne changent que l'affichage, l'application n'en sait rien.
  // Ils ne sont pas enregistrés : à chaque ouverture d'un registre, ils repartent de « Tous ».
  const filtres = {
    type: liste('filtre-type', [['', 'Tous'], ...TYPES.map((type) => [type, LIBELLES_TYPE[type]])]),
    porteur: liste('filtre-porteur', [['', 'Tous']]),
    statut: liste('filtre-statut', [['', 'Tous'], ...STATUTS.map((statut) => [statut, LIBELLES_STATUT[statut]])]),
  };
  const boutonReinitialiser = element('button', 'bouton-reinitialiser-raid', 'Réinitialiser les filtres');
  boutonReinitialiser.type = 'button';
  const barreFiltres = element('div', 'filtres-raid');
  barreFiltres.append(
    ligne(filtres.type, 'Type', 'filtre-raid'),
    ligne(filtres.porteur, 'Porteur', 'filtre-raid'),
    ligne(filtres.statut, 'Statut', 'filtre-raid'),
    boutonReinitialiser,
  );

  const formulaire = element('form', 'formulaire-raid');
  const entete = element('h4', 'formulaire-raid-titre');
  const champs = {
    type: liste('type', [['', 'Choisir un type'], ...TYPES.map((type) => [type, LIBELLES_TYPE[type]])]),
    intitule: saisie('intitule', 'text'),
    porteur: saisie('porteur', 'text'),
    echeance: saisie('echeance', 'date'),
    statut: liste('statut', STATUTS.map((statut) => [statut, LIBELLES_STATUT[statut]])),
    // « — » (valeur '') : pas encore évalué. La logique décide si c'est permis.
    probabilite: liste('probabilite', [['', '—'], ...NOTES.map((note) => [String(note), String(note)])]),
    impact: liste('impact', [['', '—'], ...NOTES.map((note) => [String(note), String(note)])]),
  };
  const ligneStatut = ligne(champs.statut, 'Statut');
  // Obligatoires à la création d'un risque ; un risque saisi avant leur arrivée peut rester sans.
  const lignesEvaluation = [ligne(champs.probabilite, 'Probabilité *'), ligne(champs.impact, 'Impact *')];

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
    ...lignesEvaluation,
    ligneStatut,
    erreurs,
    actions,
  );
  panneau.append(element('h3', 'registre-titre', 'Registre RAID'), barreFiltres, contenu, formulaire);

  let idEnModification = null; // null = mode ajout
  let elementsDuRegistre = []; // le registre complet, dans l'ordre enregistré ; on n'en filtre qu'une copie

  // « change » se déclenche quand l'utilisateur choisit une autre option.
  for (const select of Object.values(filtres)) select.addEventListener('change', () => afficherListe());
  boutonReinitialiser.addEventListener('click', () => {
    reinitialiserFiltres();
    afficherListe();
  });

  // Probabilité et impact ne concernent que les risques : les deux champs suivent le type choisi.
  champs.type.addEventListener('change', () => montrerEvaluation());

  function montrerEvaluation() {
    for (const ligneEvaluation of lignesEvaluation) ligneEvaluation.hidden = champs.type.value !== 'risque';
  }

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
      probabilite: champs.probabilite.value,
      impact: champs.impact.value,
    };
  }

  function remplir(el) {
    champs.type.value = el.type;
    champs.intitule.value = el.intitule;
    champs.porteur.value = el.porteur;
    champs.echeance.value = el.echeance ?? '';
    champs.statut.value = el.statut;
    champs.probabilite.value = el.probabilite == null ? '' : String(el.probabilite);
    champs.impact.value = el.impact == null ? '' : String(el.impact);
    montrerEvaluation();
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

  function reinitialiserFiltres() {
    for (const select of Object.values(filtres)) select.value = '';
  }

  // Remplace les porteurs proposés. Le choix en cours est gardé s'il existe encore, sinon retour à « Tous ».
  function mettreAJourPorteurs() {
    const porteurs = listePorteurs(elementsDuRegistre);
    const choix = filtres.porteur.value;
    filtres.porteur.replaceChildren(...[['', 'Tous'], ...porteurs.map((porteur) => [porteur, porteur])].map(option));
    filtres.porteur.value = porteurs.includes(choix) ? choix : '';
  }

  // Affiche les éléments qui passent les filtres, ou le message qui convient.
  function afficherListe() {
    const visibles = filtrerElements(elementsDuRegistre, {
      type: filtres.type.value,
      porteur: filtres.porteur.value,
      statut: filtres.statut.value,
    });
    if (visibles.length === 0) {
      const message = elementsDuRegistre.length === 0 ? MESSAGE_REGISTRE_VIDE : MESSAGE_AUCUN_ELEMENT;
      contenu.replaceChildren(element('p', 'registre-vide', message));
      return;
    }
    const listeElements = element('ul', 'liste-raid');
    listeElements.append(...visibles.map((el) => carteElement(el, { onModifier: passerEnModification, onClore })));
    contenu.replaceChildren(listeElements);
  }

  // Appelé par l'application après chaque changement du registre.
  // Ne remplace que la liste : la saisie en cours dans le formulaire et les filtres choisis sont gardés.
  function afficherElements(elements) {
    elementsDuRegistre = elements;
    mettreAJourPorteurs();
    afficherListe();
  }

  return {
    element: panneau,
    afficherErreurs,
    afficherElements,
    passerEnAjout,

    // Appelé à l'ouverture du registre d'un projet : filtres sur « Tous », liste à jour, formulaire en ajout.
    // Les filtres d'un projet ne passent donc jamais au registre d'un autre.
    ouvrir(elements) {
      reinitialiserFiltres();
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
  if (el.type === 'risque') carte.append(element('p', 'element-raid-criticite', texteEvaluation(el)));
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

// 'Probabilité 3 · Impact 4 · Criticité : Moyenne', ou 'Criticité : Non évaluée' pour un risque sans évaluation.
function texteEvaluation(risque) {
  const libelle = `Criticité : ${criticite(risque)}`;
  if (risque.probabilite == null || risque.impact == null) return libelle;
  return `Probabilité ${risque.probabilite} · Impact ${risque.impact} · ${libelle}`;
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
  select.append(...valeurs.map(option));
  return select;
}

// Le nom d'un porteur est posé avec textContent : du HTML dans un nom reste du texte.
function option([valeur, libelle]) {
  const el = element('option', '', libelle);
  el.value = valeur;
  return el;
}

// Classe « filtre-raid » pour les filtres, distincte de « champ-raid » (les champs du formulaire).
function ligne(champ, libelle, classe = 'champ-raid') {
  const conteneur = element('div', classe);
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
