// Formulaire unique d'ajout et de modification d'un projet.
// Il ne fait que montrer et lire les champs : c'est l'application qui décide quoi faire des données.
// Pas d'attribut « required » : le navigateur afficherait ses propres bulles à la place de nos messages.
import { LIBELLES_METEO, METEOS, nouveauProjet } from './projets.js';

export const MESSAGE_STOCKAGE =
  "Impossible d'enregistrer dans ce navigateur (stockage plein ou bloqué). Les modifications n'ont pas été appliquées.";

// onValider(donnees) : appelé à la validation du formulaire ; onAnnuler() : bouton « Annuler ».
export function creerFormulaire({ onValider, onAnnuler }) {
  const formulaire = element('form', 'formulaire-projet');
  const entete = element('h2', 'formulaire-titre');

  const champs = {
    titre: saisie('titre', 'text'),
    pm: saisie('pm', 'text'),
    debut: saisie('debut', 'date'),
    fin: saisie('fin', 'date'),
    meteo: listeMeteo(),
  };

  const erreurs = element('div', 'erreurs');
  erreurs.setAttribute('role', 'alert');

  const boutonValider = element('button', 'bouton-valider');
  boutonValider.type = 'submit';
  const boutonAnnuler = element('button', 'bouton-annuler', 'Annuler');
  boutonAnnuler.type = 'button';
  const actions = element('div', 'actions');
  actions.append(boutonValider, boutonAnnuler);

  formulaire.append(
    entete,
    element('p', 'mention', '* champ obligatoire'),
    ligne(champs.titre, 'Titre *'),
    ligne(champs.pm, 'Nom du PM *'),
    ligne(champs.debut, 'Date de début *'),
    ligne(champs.fin, 'Date de fin'),
    ligne(champs.meteo, 'Météo'),
    erreurs,
    actions,
  );

  formulaire.addEventListener('submit', (evenement) => {
    // Sans ça, le navigateur enverrait le formulaire et rechargerait la page.
    evenement.preventDefault();
    onValider(lire());
  });
  boutonAnnuler.addEventListener('click', () => onAnnuler());

  function lire() {
    return {
      titre: champs.titre.value,
      pm: champs.pm.value,
      debut: champs.debut.value,
      fin: champs.fin.value || null,
      meteo: champs.meteo.value,
    };
  }

  function remplir(projet) {
    champs.titre.value = projet.titre;
    champs.pm.value = projet.pm;
    champs.debut.value = projet.debut;
    champs.fin.value = projet.fin ?? '';
    champs.meteo.value = projet.meteo;
  }

  function afficherErreurs(messages) {
    erreurs.replaceChildren(...messages.map((message) => element('p', '', message)));
  }

  return {
    element: formulaire,
    afficherErreurs,

    passerEnAjout() {
      remplir(nouveauProjet());
      entete.textContent = 'Nouveau projet';
      boutonValider.textContent = 'Ajouter';
      boutonAnnuler.hidden = true;
      champs.debut.disabled = false;
      afficherErreurs([]);
    },

    // La date de début est grisée : elle n'est plus modifiable après la création.
    passerEnModification(projet) {
      remplir(projet);
      entete.textContent = 'Modifier le projet';
      boutonValider.textContent = 'Enregistrer les modifications';
      boutonAnnuler.hidden = false;
      champs.debut.disabled = true;
      afficherErreurs([]);
      champs.titre.focus();
    },
  };
}

function saisie(nom, type) {
  const champ = document.createElement('input');
  champ.type = type;
  champ.id = `champ-${nom}`;
  champ.name = nom;
  return champ;
}

function listeMeteo() {
  const liste = document.createElement('select');
  liste.id = 'champ-meteo';
  liste.name = 'meteo';
  for (const meteo of METEOS) {
    const option = element('option', '', LIBELLES_METEO[meteo]);
    option.value = meteo;
    liste.append(option);
  }
  return liste;
}

// Un champ avec son étiquette ; « for » relie l'étiquette au champ (un clic dessus y place le curseur).
function ligne(champ, libelle) {
  const conteneur = element('div', 'champ');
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
