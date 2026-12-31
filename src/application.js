// Chef d'orchestre de la page : garde la liste des projets et les registres RAID en mémoire, relie
// les formulaires, les règles métier (projets.js, raid.js), le stockage et l'affichage.
import { creerBarreFiltres } from './barre-filtres.js';
import { creerEcranReglages } from './ecran-reglages.js';
import { creerFormulaire, MESSAGE_STOCKAGE } from './formulaire.js';
import { afficherPortefeuille, MESSAGE_AUCUN_RESULTAT, MESSAGE_VIDE } from './portefeuille.js';
import { ajouterProjet, dateDuJour, modifierProjet, supprimerProjet } from './projets.js';
import {
  ajouterElement,
  clore,
  indicateursDuRegistre,
  modifierElement,
  registreDuProjet,
  remplacerRegistre,
  supprimerRegistre,
} from './raid.js';
import { creerRegistreRaid } from './registre-raid.js';
import { charger, enregistrer } from './stockage.js';
import { chargerRegistres, enregistrerRegistres } from './stockage-raid.js';
import { chargerReglages, effacerCle, enregistrerCle, enregistrerModele } from './stockage-reglages.js';
import { filtrerProjets, listePms, trierProjets } from './tri-filtres.js';

export function demarrerApplication(racine) {
  const charge = charger();
  let projets = charge.projets; // toujours dans l'ordre d'ajout, comme dans le stockage
  let ecartes = charge.ecartes;
  let idEnModification = null; // null = mode ajout
  let registres = chargerRegistres(); // { [id du projet]: [élément RAID, …] }
  let idProjetRaid = null; // projet dont le registre est ouvert ; null = aucun

  const formulaire = creerFormulaire({ onValider: valider, onAnnuler: passerEnAjout });
  // Le tri et les filtres ne sont pas enregistrés : à chaque ouverture, on repart du tri par défaut, sans filtre.
  const barre = creerBarreFiltres({ onChanger: afficher });
  // Un seul panneau pour toute la page : il est déplacé sous la carte du projet ouvert.
  const panneauRaid = creerRegistreRaid({ onValider: validerElementRaid, onClore: cloreElementRaid });
  const zoneListe = document.createElement('section');

  // Deux écrans dans la même page : l'un est caché quand l'autre est montré. Le portefeuille
  // n'est pas reconstruit, donc une saisie en cours y est retrouvée au retour des réglages.
  const boutonReglages = document.createElement('button');
  boutonReglages.type = 'button';
  boutonReglages.className = 'bouton-reglages';
  boutonReglages.textContent = 'Réglages';
  boutonReglages.addEventListener('click', () => {
    montrerReglages(true);
    ecranReglages.placerFocus();
  });
  const ecranPortefeuille = document.createElement('div');
  ecranPortefeuille.className = 'ecran-portefeuille';
  ecranPortefeuille.append(boutonReglages, formulaire.element, barre.element, zoneListe);
  const ecranReglages = creerEcranReglages({
    onEnregistrerCle: (saisie) => changerReglages(() => enregistrerCle(saisie)),
    onEffacerCle: () => changerReglages(effacerCle),
    onChoisirModele: (modele) => changerReglages(() => enregistrerModele(modele)),
    onRetour: () => {
      montrerReglages(false);
      boutonReglages.focus();
    },
  });
  racine.append(ecranPortefeuille, ecranReglages.element);

  montrerReglages(false);

  passerEnAjout();
  afficher();

  function montrerReglages(visible) {
    ecranPortefeuille.hidden = visible;
    ecranReglages.element.hidden = !visible;
    afficherReglages(); // vide aussi une clé tapée mais pas enregistrée
  }

  // La clé elle-même n'est pas transmise à l'écran.
  function afficherReglages() {
    const { cle, modele } = chargerReglages();
    ecranReglages.afficher({ clePresente: cle !== null, modele });
  }

  // changement() écrit dans le stockage et peut renvoyer des messages d'erreur.
  function changerReglages(changement) {
    let erreurs;
    try {
      erreurs = changement() ?? [];
    } catch {
      erreurs = [MESSAGE_STOCKAGE];
    }
    afficherReglages();
    ecranReglages.afficherErreurs(erreurs);
  }

  // Filtre puis trie une copie pour l'affichage ; la liste en mémoire n'est pas touchée.
  function afficher() {
    barre.mettreAJourPms(listePms(projets)); // un PM disparu fait revenir le filtre à « Tous »
    const { tri, meteo, pm } = barre.lire();
    const visibles = trierProjets(filtrerProjets(projets, { meteo, pm }), tri);
    const aujourdHui = dateDuJour(); // lue une fois par affichage, puis transmise au calcul

    afficherPortefeuille(zoneListe, visibles, {
      ecartes,
      messageVide: projets.length === 0 ? MESSAGE_VIDE : MESSAGE_AUCUN_RESULTAT,
      onModifier: commencerModification,
      onSupprimer: supprimer,
      onRegistre: basculerRegistre,
      panneau: idProjetRaid === null ? null : { idProjet: idProjetRaid, element: panneauRaid.element },
      indicateurs: (projet) => indicateursDuRegistre(registreDuProjet(registres, projet.id), aujourdHui),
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
    if (!window.confirm(`Supprimer le projet « ${projet.titre} » et son registre RAID ?`)) return;

    if (!appliquer(supprimerProjet(projets, projet.id))) return;
    supprimerRegistreDuProjet(projet.id);
    // Le formulaire ne doit pas rester sur un projet qui n'existe plus.
    if (idEnModification === projet.id) passerEnAjout();
    if (idProjetRaid === projet.id) idProjetRaid = null;
    afficher();
  }

  // Le projet est déjà supprimé : si l'écriture du registre échoue, il reste dans le stockage
  // un registre orphelin, invisible et sans effet (aucun projet ne porte plus cet id).
  function supprimerRegistreDuProjet(idProjet) {
    if (!Object.hasOwn(registres, idProjet)) return;
    registres = supprimerRegistre(registres, idProjet);
    try {
      enregistrerRegistres(registres);
    } catch {
      // rien à faire : voir le commentaire ci-dessus
    }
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

  // Bouton « Registre RAID » : ouvre le registre de ce projet, ou le referme s'il est déjà ouvert.
  function basculerRegistre(projet) {
    if (idProjetRaid === projet.id) {
      idProjetRaid = null;
    } else {
      idProjetRaid = projet.id;
      panneauRaid.ouvrir(registreDuProjet(registres, projet.id));
    }
    afficher();
  }

  function validerElementRaid(donnees, idElement) {
    const elements = registreDuProjet(registres, idProjetRaid);
    const resultat =
      idElement === null ? ajouterElement(elements, donnees) : modifierElement(elements, idElement, donnees);

    if (resultat.erreurs.length > 0) {
      panneauRaid.afficherErreurs(resultat.erreurs); // la saisie reste dans le formulaire
      return;
    }

    if (!appliquerRaid(resultat.elements)) return;
    panneauRaid.passerEnAjout();
    panneauRaid.afficherElements(resultat.elements);
  }

  function cloreElementRaid(element) {
    const resultat = clore(registreDuProjet(registres, idProjetRaid), element.id);
    if (resultat.erreurs.length > 0) {
      panneauRaid.afficherErreurs(resultat.erreurs);
      return;
    }
    if (!appliquerRaid(resultat.elements)) return;
    panneauRaid.afficherElements(resultat.elements);
  }

  // Comme pour les projets : on enregistre d'abord, la mémoire ne change que si l'écriture a réussi.
  // Seule la clé du registre est écrite : les projets enregistrés ne sont pas touchés.
  function appliquerRaid(elements) {
    const nouveaux = remplacerRegistre(registres, idProjetRaid, elements);
    try {
      enregistrerRegistres(nouveaux);
    } catch {
      panneauRaid.afficherErreurs([MESSAGE_STOCKAGE]);
      return false;
    }
    registres = nouveaux;
    afficher(); // les indicateurs du portefeuille suivent le registre ; le panneau ouvert est gardé
    return true;
  }
}
