// Chef d'orchestre de la page : garde la liste des projets en mémoire, relie le formulaire,
// les règles métier (projets.js), le stockage et l'affichage.
import { creerFormulaire, MESSAGE_STOCKAGE } from './formulaire.js';
import { afficherPortefeuille } from './portefeuille.js';
import { ajouterProjet, modifierProjet } from './projets.js';
import { charger, enregistrer } from './stockage.js';

export function demarrerApplication(racine) {
  const charge = charger();
  let projets = charge.projets;
  let ecartes = charge.ecartes;
  let idEnModification = null; // null = mode ajout

  const formulaire = creerFormulaire({ onValider: valider, onAnnuler: passerEnAjout });
  const zoneListe = document.createElement('section');
  racine.append(formulaire.element, zoneListe);

  passerEnAjout();
  afficher();

  function afficher() {
    afficherPortefeuille(zoneListe, projets, { ecartes, onModifier: commencerModification });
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

    try {
      enregistrer(resultat.projets);
    } catch {
      formulaire.afficherErreurs([MESSAGE_STOCKAGE]); // rien n'est appliqué si l'enregistrement échoue
      return;
    }

    projets = resultat.projets;
    ecartes = 0; // les projets écartés viennent d'être définitivement supprimés du stockage
    passerEnAjout();
    afficher();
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
