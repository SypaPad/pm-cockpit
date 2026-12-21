// Chef d'orchestre de la page : garde la liste des projets en mémoire, relie le formulaire,
// les règles métier (projets.js), le stockage et l'affichage.
import { creerBarreFiltres } from './barre-filtres.js';
import { creerFormulaire, MESSAGE_STOCKAGE } from './formulaire.js';
import { afficherPortefeuille, MESSAGE_AUCUN_RESULTAT, MESSAGE_VIDE } from './portefeuille.js';
import { ajouterProjet, modifierProjet, supprimerProjet } from './projets.js';
import { charger, enregistrer } from './stockage.js';
import { filtrerProjets, listePms, trierProjets } from './tri-filtres.js';

export function demarrerApplication(racine) {
  const charge = charger();
  let projets = charge.projets; // toujours dans l'ordre d'ajout, comme dans le stockage
  let ecartes = charge.ecartes;
  let idEnModification = null; // null = mode ajout

  const formulaire = creerFormulaire({ onValider: valider, onAnnuler: passerEnAjout });
  // Les réglages ne sont pas enregistrés : à chaque ouverture, on repart du tri par défaut, sans filtre.
  const barre = creerBarreFiltres({ onChanger: afficher });
  const zoneListe = document.createElement('section');
  racine.append(formulaire.element, barre.element, zoneListe);

  passerEnAjout();
  afficher();

  // Filtre puis trie une copie pour l'affichage ; la liste en mémoire n'est pas touchée.
  function afficher() {
    barre.mettreAJourPms(listePms(projets)); // un PM disparu fait revenir le filtre à « Tous »
    const { tri, meteo, pm } = barre.lire();
    const visibles = trierProjets(filtrerProjets(projets, { meteo, pm }), tri);

    afficherPortefeuille(zoneListe, visibles, {
      ecartes,
      messageVide: projets.length === 0 ? MESSAGE_VIDE : MESSAGE_AUCUN_RESULTAT,
      onModifier: commencerModification,
      onSupprimer: supprimer,
    });
  }

  function valider(donnees) {
    const resultat =
      idEnModification === null
        ? ajouterProjet(projets, donnees)
        : modifierProjet(projets, idEnModification, donnees);

    if (resultat.erreurs.length > 0) {
      formulaire.afficherErreurs(resultat.erreurs); // la saisie reste dans le formulaire
      return;
    }

    if (!appliquer(resultat.projets)) return;
    passerEnAjout();
    afficher();
  }

  function supprimer(projet) {
    // confirm() ouvre la boîte « OK / Annuler » du navigateur et renvoie true si on clique OK.
    if (!window.confirm(`Supprimer le projet « ${projet.titre} » ?`)) return;

    if (!appliquer(supprimerProjet(projets, projet.id))) return;
    // Le formulaire ne doit pas rester sur un projet qui n'existe plus.
    if (idEnModification === projet.id) passerEnAjout();
    afficher();
  }

  // Enregistre d'abord ; la liste en mémoire ne change que si l'enregistrement a réussi.
  function appliquer(nouveauxProjets) {
    try {
      enregistrer(nouveauxProjets);
    } catch {
      formulaire.afficherErreurs([MESSAGE_STOCKAGE]);
      return false;
    }
    projets = nouveauxProjets;
    ecartes = 0; // les projets écartés viennent d'être définitivement supprimés du stockage
    return true;
  }

  function commencerModification(projet) {
    idEnModification = projet.id;
    formulaire.passerEnModification(projet);
  }

  function passerEnAjout() {
    idEnModification = null;
    formulaire.passerEnAjout();
  }
}
