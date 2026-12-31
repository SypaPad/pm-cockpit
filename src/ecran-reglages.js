// Écran des réglages : la clé API et le modèle.
// Il ne reçoit jamais la clé enregistrée, seulement « présente ou non » : il ne peut donc pas l'afficher.
// Comme les autres écrans, il ne décide rien : il montre, lit les champs, et prévient l'application.
import { MODELES } from './stockage-reglages.js';

export const MESSAGE_AUCUNE_CLE = 'Aucune clé';
export const MESSAGE_CLE_ENREGISTREE = 'Clé enregistrée';

// onEnregistrerCle(saisie), onEffacerCle(), onChoisirModele(id du modèle), onRetour().
export function creerEcranReglages({ onEnregistrerCle, onEffacerCle, onChoisirModele, onRetour }) {
  const ecran = element('section', 'ecran-reglages');

  const boutonRetour = bouton('bouton-retour', '← Retour au portefeuille');
  const etatCle = element('p', 'etat-cle');
  etatCle.setAttribute('role', 'status'); // les lecteurs d'écran annoncent le changement

  const champCle = document.createElement('input');
  champCle.type = 'password'; // des points à la place des caractères
  champCle.id = 'champ-cle-api';
  champCle.autocomplete = 'off'; // une demande : certains navigateurs proposent quand même de la retenir

  const boutonEnregistrer = bouton('bouton-enregistrer-cle', 'Enregistrer la clé');
  boutonEnregistrer.type = 'submit';
  const boutonEffacer = bouton('bouton-effacer-cle', 'Effacer la clé');
  const actions = element('div', 'actions');
  actions.append(boutonEnregistrer, boutonEffacer);

  const erreurs = element('div', 'erreurs-reglages');
  erreurs.setAttribute('role', 'alert');

  // Le champ n'a pas d'attribut « name » : même si le navigateur envoyait le formulaire,
  // la clé ne se retrouverait pas dans l'adresse de la page.
  const formulaire = element('form', 'formulaire-cle');
  formulaire.append(etatCle, ligne(champCle, 'Clé API Anthropic'), actions);

  const champModele = document.createElement('select');
  champModele.id = 'champ-modele';
  for (const modele of MODELES) {
    const option = element('option', '', modele.libelle);
    option.value = modele.id;
    champModele.append(option);
  }

  ecran.append(
    boutonRetour,
    element('h2', 'reglages-titre', 'Réglages'),
    element('p', 'mention', 'La clé reste dans ce navigateur, en clair : ne pas l’enregistrer sur un ordinateur partagé.'),
    formulaire,
    ligne(champModele, 'Modèle'),
    erreurs,
  );

  formulaire.addEventListener('submit', (evenement) => {
    evenement.preventDefault(); // sinon le navigateur rechargerait la page
    onEnregistrerCle(champCle.value);
  });
  boutonEffacer.addEventListener('click', () => onEffacerCle());
  champModele.addEventListener('change', () => onChoisirModele(champModele.value));
  boutonRetour.addEventListener('click', () => onRetour());

  function afficherErreurs(messages) {
    erreurs.replaceChildren(...messages.map((message) => element('p', '', message)));
  }

  return {
    element: ecran,
    afficherErreurs,
    // Sans cela, une personne au clavier repartirait du haut de la page en changeant d'écran.
    placerFocus: () => boutonRetour.focus(),

    // Remet l'écran à jour ; le champ de la clé est toujours vidé.
    afficher({ clePresente, modele }) {
      etatCle.textContent = clePresente ? MESSAGE_CLE_ENREGISTREE : MESSAGE_AUCUNE_CLE;
      boutonEffacer.hidden = !clePresente;
      champCle.value = '';
      champModele.value = modele;
      afficherErreurs([]);
    },
  };
}

// Un champ avec son étiquette, reliée par « for ».
function ligne(champ, libelle) {
  const conteneur = element('div', 'champ-reglages');
  const etiquette = element('label', '', libelle);
  etiquette.htmlFor = champ.id;
  conteneur.append(etiquette, champ);
  return conteneur;
}

function bouton(classe, texte) {
  const el = element('button', classe, texte);
  el.type = 'button';
  return el;
}

function element(balise, classe, texte = '') {
  const el = document.createElement(balise);
  if (classe) el.className = classe;
  el.textContent = texte;
  return el;
}
