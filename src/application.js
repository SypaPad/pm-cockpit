// Chef d'orchestre de la page : garde la liste des projets et les registres RAID en mémoire, relie
// les formulaires, les règles métier (projets.js, raid.js), le stockage et l'affichage.
import { appelerIA } from './appel-ia.js';
import { accepterProposition } from './accepter-proposition.js';
import { creerBarreFiltres } from './barre-filtres.js';
import {
  ajouterCompteRendu,
  changerSort,
  comptesRendusDuProjet,
  entreeEnAttente,
  trierComptesRendus,
} from './comptes-rendus.js';
import { calculerCout } from './cout-ia.js';
import { creerEcranCompteRendu, MESSAGE_SANS_CLE } from './ecran-compte-rendu.js';
import { creerEcranReglages } from './ecran-reglages.js';
import { creerFormulaire, MESSAGE_STOCKAGE } from './formulaire.js';
import { creerPanneauSauvegarde, telecharger } from './panneau-sauvegarde.js';
import { afficherPortefeuille, MESSAGE_AUCUN_RESULTAT, MESSAGE_VIDE } from './portefeuille.js';
import { ajouterProjet, dateDuJour, modifierProjet, supprimerProjet } from './projets.js';
import { construireRequete, validerCompteRendu } from './prompt-ia.js';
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
import { compter, construireExport, lireSauvegarde } from './sauvegarde.js';
import { charger, enregistrer } from './stockage.js';
import { chargerComptesRendus, enregistrerComptesRendus } from './stockage-comptes-rendus.js';
import { chargerRegistres, enregistrerRegistres } from './stockage-raid.js';
import { chargerReglages, effacerCle, enregistrerCle, enregistrerModele } from './stockage-reglages.js';
import { remplacerTout } from './stockage-sauvegarde.js';
import { filtrerProjets, listePms, trierProjets } from './tri-filtres.js';
import { verifierReponse } from './verifier-reponse.js';

const MESSAGE_DEJA_TRAITEE = 'Cette proposition a déjà été traitée.';

export function demarrerApplication(racine) {
  const charge = charger();
  let projets = charge.projets; // toujours dans l'ordre d'ajout, comme dans le stockage
  let ecartes = charge.ecartes;
  let idEnModification = null; // null = mode ajout
  let registres = chargerRegistres(); // { [id du projet]: [élément RAID, …] }
  let comptesRendus = chargerComptesRendus(); // { [id du projet]: [compte rendu, …] }
  let idProjetRaid = null; // projet dont le registre est ouvert ; null = aucun
  let idProjetCompteRendu = null; // projet dont la zone « Compte rendu » est ouverte ; null = aucune
  let importEnAttente = null; // données d'un fichier contrôlé, tant que l'utilisateur n'a pas confirmé
  let nombreImports = 0; // change à chaque import : une analyse lancée avant est ignorée à son retour
  const ecransCompteRendu = new Map(); // id du projet → sa zone, créée à la première ouverture

  const formulaire = creerFormulaire({ onValider: valider, onAnnuler: passerEnAjout });
  // Le tri et les filtres ne sont pas enregistrés : à chaque ouverture, on repart du tri par défaut, sans filtre.
  const barre = creerBarreFiltres({ onChanger: afficher });
  // Un seul panneau pour toute la page : il est déplacé sous la ligne du projet ouvert.
  const panneauRaid = creerRegistreRaid({ onValider: validerElementRaid, onClore: cloreElementRaid });
  const zoneListe = document.createElement('section');

  // Deux écrans dans la même page : l'un est caché quand l'autre est montré. Le portefeuille
  // n'est pas reconstruit, donc une saisie en cours y est retrouvée au retour des réglages.
  const boutonReglages = document.createElement('button');
  boutonReglages.type = 'button';
  boutonReglages.className = 'bouton-reglages';
  boutonReglages.textContent = 'Réglages';
  boutonReglages.addEventListener('click', ouvrirReglages);
  const ecranPortefeuille = document.createElement('div');
  ecranPortefeuille.className = 'ecran-portefeuille';
  ecranPortefeuille.append(boutonReglages, barre.element, zoneListe, formulaire.element);
  const ecranReglages = creerEcranReglages({
    onEnregistrerCle: (saisie) => changerReglages(() => enregistrerCle(saisie)),
    onEffacerCle: () => changerReglages(effacerCle),
    onChoisirModele: (modele) => changerReglages(() => enregistrerModele(modele)),
    onRetour: () => {
      montrerReglages(false);
      boutonReglages.focus();
    },
  });
  const panneauSauvegarde = creerPanneauSauvegarde({
    onExporter: exporter,
    onFichier: preparerImport,
    onConfirmer: confirmerImport,
    onAnnuler: () => {
      oublierImport();
      panneauSauvegarde.placerFocus();
    },
  });
  ecranReglages.element.append(panneauSauvegarde.element);
  racine.append(ecranPortefeuille, ecranReglages.element);

  montrerReglages(false);

  passerEnAjout();
  afficher();

  function ouvrirReglages() {
    montrerReglages(true);
    ecranReglages.placerFocus();
  }

  function montrerReglages(visible) {
    ecranPortefeuille.hidden = visible;
    ecranReglages.element.hidden = !visible;
    afficherReglages(); // vide aussi une clé tapée mais pas enregistrée
    oublierImport();
  }

  function exporter() {
    const date = dateDuJour();
    const contenu = construireExport({ projets, registres, comptesRendus }, date);
    telecharger(`pm-cockpit-${date}.json`, JSON.stringify(contenu, null, 2));
  }

  // Le fichier est contrôlé et résumé ; rien n'est écrit avant confirmerImport().
  function preparerImport(texte) {
    oublierImport();
    const { donnees, erreur } = lireSauvegarde(texte);
    if (erreur) return panneauSauvegarde.afficherErreur(erreur);
    importEnAttente = donnees;
    panneauSauvegarde.demanderConfirmation(compter({ projets, registres, comptesRendus }), compter(donnees));
  }

  function oublierImport() {
    importEnAttente = null;
    panneauSauvegarde.reinitialiser();
  }

  // Le seul endroit où un import remplace les données : d'abord le stockage, puis la mémoire.
  function confirmerImport() {
    if (importEnAttente === null) return;
    const donnees = importEnAttente;
    oublierImport();
    try {
      remplacerTout(donnees);
    } catch {
      panneauSauvegarde.afficherErreur(MESSAGE_STOCKAGE);
      return;
    }
    ({ projets, registres, comptesRendus } = donnees);
    ecartes = 0;
    nombreImports += 1;
    idProjetRaid = null;
    idProjetCompteRendu = null;
    ecransCompteRendu.clear();
    passerEnAjout();
    afficher();
    panneauSauvegarde.afficherImporte();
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
      onCompteRendu: basculerCompteRendu,
      panneau: panneauOuvert(),
      indicateurs: (projet) => indicateursDuRegistre(registreDuProjet(registres, projet.id), aujourdHui),
    });
  }

  // Un seul panneau à la fois : le registre ou le compte rendu d'un projet.
  function panneauOuvert() {
    if (idProjetRaid !== null) return { idProjet: idProjetRaid, element: panneauRaid.element, genre: 'registre' };
    if (idProjetCompteRendu !== null) {
      const { element } = ecransCompteRendu.get(idProjetCompteRendu);
      return { idProjet: idProjetCompteRendu, element, genre: 'compte-rendu' };
    }
    return null;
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
    if (!window.confirm(`Supprimer le projet « ${projet.titre} », son registre RAID et ses comptes rendus ?`)) return;

    if (!appliquer(supprimerProjet(projets, projet.id))) return;
    supprimerRegistreDuProjet(projet.id);
    supprimerComptesRendusDuProjet(projet.id);
    // Le formulaire ne doit pas rester sur un projet qui n'existe plus.
    if (idEnModification === projet.id) passerEnAjout();
    if (idProjetRaid === projet.id) idProjetRaid = null;
    if (idProjetCompteRendu === projet.id) idProjetCompteRendu = null;
    ecransCompteRendu.delete(projet.id);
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

  // Même principe : en cas d'échec, des comptes rendus orphelins et sans effet restent dans le stockage.
  function supprimerComptesRendusDuProjet(idProjet) {
    if (!Object.hasOwn(comptesRendus, idProjet)) return;
    const { [idProjet]: _supprimes, ...reste } = comptesRendus;
    comptesRendus = reste;
    try {
      enregistrerComptesRendus(comptesRendus);
    } catch {
      // rien à faire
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
      idProjetCompteRendu = null;
      panneauRaid.ouvrir(registreDuProjet(registres, projet.id));
    }
    afficher();
  }

  function basculerCompteRendu(projet) {
    if (idProjetCompteRendu === projet.id) {
      idProjetCompteRendu = null;
    } else {
      idProjetCompteRendu = projet.id;
      idProjetRaid = null;
      if (!ecransCompteRendu.has(projet.id)) {
        const ecran = creerEcranCompteRendu({
          onAnalyser: (saisie) => analyser(projet.id, ecran, saisie),
          onReglages: ouvrirReglages,
          onAccepter: (idCompteRendu, position, corrections) => accepter(projet.id, idCompteRendu, position, corrections),
          onRejeter: (idCompteRendu, position) => rejeter(projet.id, idCompteRendu, position),
        });
        ecransCompteRendu.set(projet.id, ecran);
      }
      afficherComptesRendus(projet.id); // le registre a pu changer depuis la dernière ouverture
    }
    afficher();
  }

  function afficherComptesRendus(idProjet) {
    const liste = trierComptesRendus(comptesRendusDuProjet(comptesRendus, idProjet));
    ecransCompteRendu.get(idProjet).afficher(liste, registreDuProjet(registres, idProjet));
  }

  // Un appel payant à l'IA. Rien n'est écrit dans le registre : le compte rendu est gardé, ses propositions attendent.
  async function analyser(idProjet, ecran, { texte, date }) {
    const erreurs = validerCompteRendu({ texte, date });
    if (erreurs.length > 0) return ecran.afficherErreurs(erreurs);
    const { cle, modele } = chargerReglages();
    if (cle === null) return ecran.afficherErreurs([MESSAGE_SANS_CLE], { reglages: true });

    ecran.demarrer();
    const importsAuDepart = nombreImports;
    const corps = construireRequete({ modele, texte, date, elements: registreDuProjet(registres, idProjet) });
    const { reponse, erreur } = await appelerIA({ cle, corps });
    if (nombreImports !== importsAuDepart) return; // données remplacées pendant l'appel, même si l'id existe encore
    if (!projets.some((projet) => projet.id === idProjet)) return; // projet supprimé pendant l'appel
    if (erreur) return ecran.terminer({ erreur });

    const cout = calculerCout(modele, reponse?.usage);
    // Le registre est relu ici : il a pu changer pendant l'appel.
    const analyse = verifierReponse(reponse, registreDuProjet(registres, idProjet));
    if (analyse.erreur) return ecran.terminer({ erreur: analyse.erreur, cout });

    const liste = ajouterCompteRendu(comptesRendusDuProjet(comptesRendus, idProjet), { date, texte, ...analyse });
    comptesRendus = { ...comptesRendus, [idProjet]: liste };
    // L'analyse est déjà payée : même si l'écriture échoue, elle reste en mémoire et à l'écran.
    let garde = true;
    try {
      enregistrerComptesRendus(comptesRendus);
    } catch {
      garde = false;
    }
    ecran.terminer({ cout, vide: liste.at(-1).propositions.length === 0, garde });
    afficherComptesRendus(idProjet);
  }

  // Accord de l'utilisateur sur une proposition : écrit le registre, puis le sort de la proposition.
  // Renvoie les messages d'erreur ; une liste vide veut dire que c'est fait.
  function accepter(idProjet, idCompteRendu, position, corrections) {
    const liste = comptesRendusDuProjet(comptesRendus, idProjet);
    const entree = entreeEnAttente(liste, idCompteRendu, position);
    if (!entree) return [MESSAGE_DEJA_TRAITEE];

    const elements = registreDuProjet(registres, idProjet);
    const resultat = accepterProposition(elements, entree.proposition, corrections);
    if (resultat.erreurs.length > 0) return resultat.erreurs;

    const { id: idElement, corrigee } = resultat;
    const nouveauxRegistres = remplacerRegistre(registres, idProjet, resultat.elements);
    const nouveauxComptesRendus = {
      ...comptesRendus,
      [idProjet]: changerSort(liste, idCompteRendu, position, { sort: 'acceptee', idElement, corrigee }),
    };
    try {
      enregistrerRegistres(nouveauxRegistres);
      enregistrerComptesRendus(nouveauxComptesRendus);
    } catch {
      retablirRegistres();
      return [MESSAGE_STOCKAGE];
    }
    registres = nouveauxRegistres;
    comptesRendus = nouveauxComptesRendus;
    afficherComptesRendus(idProjet);
    afficher(); // les indicateurs suivent le registre
    return [];
  }

  // Les deux écritures vont ensemble : si la seconde échoue, la première est annulée. Sinon la proposition,
  // toujours en attente, pourrait être acceptée une deuxième fois et créer un doublon.
  function retablirRegistres() {
    try {
      enregistrerRegistres(registres);
    } catch {
      // le registre n'a pas pu être écrit du tout : l'ancien est toujours en place
    }
  }

  function rejeter(idProjet, idCompteRendu, position) {
    const suite = changerSort(comptesRendusDuProjet(comptesRendus, idProjet), idCompteRendu, position, { sort: 'rejetee' });
    if (!suite) return [MESSAGE_DEJA_TRAITEE];
    const nouveaux = { ...comptesRendus, [idProjet]: suite };
    try {
      enregistrerComptesRendus(nouveaux);
    } catch {
      return [MESSAGE_STOCKAGE];
    }
    comptesRendus = nouveaux;
    afficherComptesRendus(idProjet);
    return [];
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
