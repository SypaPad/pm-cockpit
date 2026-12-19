// Règles métier d'un projet, sans aucun accès à la page ni au stockage :
// chaque fonction reçoit la liste des projets et renvoie une nouvelle liste (l'ancienne n'est jamais modifiée).
// Un projet : { id, titre, pm, debut, fin, meteo }, dates au format AAAA-MM-JJ, fin = null si absente.

export const METEOS = ['vert', 'orange', 'rouge'];
export const LIBELLES_METEO = { vert: 'Vert', orange: 'Orange', rouge: 'Rouge' };

const LIBELLES = { titre: 'Titre', pm: 'Nom du PM', debut: 'Date de début' };

// Date du jour en heure locale, au format AAAA-MM-JJ.
// Pas de toISOString() : elle donne la date en UTC, donc celle de la veille entre minuit et 1 h à Paris.
export function dateDuJour(maintenant = new Date()) {
  const annee = maintenant.getFullYear();
  const mois = String(maintenant.getMonth() + 1).padStart(2, '0');
  const jour = String(maintenant.getDate()).padStart(2, '0');
  return `${annee}-${mois}-${jour}`;
}

// '2026-12-19' → '19/12/2026' ; une date absente donne une chaîne vide.
export function formaterDate(dateIso) {
  if (!dateIso) return '';
  const [annee, mois, jour] = dateIso.split('-');
  return `${jour}/${mois}/${annee}`;
}

// Valeurs proposées au moment de créer un projet (modifiables avant l'enregistrement).
export function nouveauProjet() {
  return { titre: '', pm: '', debut: dateDuJour(), fin: null, meteo: 'vert' };
}

// Met les données reçues (d'un formulaire, par exemple) dans la forme d'un projet.
function normaliser(donnees) {
  return {
    titre: String(donnees.titre ?? '').trim(),
    pm: String(donnees.pm ?? '').trim(),
    debut: donnees.debut ?? dateDuJour(),
    fin: donnees.fin ? donnees.fin : null,
    meteo: donnees.meteo ?? 'vert',
  };
}

// Renvoie la liste des messages d'erreur ; une liste vide veut dire que le projet est valide.
export function validerProjet(projet) {
  const erreurs = [];

  const manquants = Object.keys(LIBELLES).filter((champ) => !projet[champ]);
  if (manquants.length > 0) {
    erreurs.push(`Champs obligatoires à remplir : ${manquants.map((champ) => LIBELLES[champ]).join(', ')}.`);
  }

  // Les dates AAAA-MM-JJ se comparent correctement comme du texte.
  if (projet.debut && projet.fin && projet.fin < projet.debut) {
    erreurs.push('La date de fin doit être postérieure ou égale à la date de début.');
  }

  if (!METEOS.includes(projet.meteo)) {
    erreurs.push(`Météo invalide : choisir parmi ${METEOS.join(', ')}.`);
  }

  return erreurs;
}

// Renvoie { projets, erreurs } : en cas d'erreur, la liste est rendue telle quelle.
export function ajouterProjet(projets, donnees) {
  const projet = normaliser(donnees);
  const erreurs = validerProjet(projet);
  if (erreurs.length > 0) return { projets, erreurs };

  return { projets: [...projets, { id: crypto.randomUUID(), ...projet }], erreurs: [] };
}

// Modifie tous les champs sauf l'id et la date de début, qui restent ceux d'origine.
export function modifierProjet(projets, id, changements) {
  const ancien = projets.find((projet) => projet.id === id);
  if (!ancien) return { projets, erreurs: ['Projet introuvable.'] };

  const { id: _id, debut: _debut, ...modifiables } = changements;
  const projet = { id: ancien.id, ...normaliser({ ...ancien, ...modifiables }) };
  const erreurs = validerProjet(projet);
  if (erreurs.length > 0) return { projets, erreurs };

  return { projets: projets.map((p) => (p.id === id ? projet : p)), erreurs: [] };
}

// La demande de confirmation est faite par la page, avant d'appeler cette fonction.
export function supprimerProjet(projets, id) {
  return projets.filter((projet) => projet.id !== id);
}
