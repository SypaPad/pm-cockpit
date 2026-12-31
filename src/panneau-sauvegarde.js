// Partie « Sauvegarde » des réglages : exporter toutes les données, ou les remplacer par celles d'un fichier.
// Comme les autres écrans, il ne décide rien : il montre, lit le fichier choisi, et prévient l'application.

export const MESSAGE_IMPORTE = 'Données importées.';
export const MESSAGE_LECTURE = 'Le navigateur n’a pas pu lire ce fichier.';

// onExporter(), onFichier(texte du fichier), onConfirmer(), onAnnuler().
export function creerPanneauSauvegarde({ onExporter, onFichier, onConfirmer, onAnnuler }) {
  const panneau = element('section', 'sauvegarde');

  // Le champ fichier du navigateur est caché : le bouton « Importer » l'ouvre à sa place.
  const champFichier = document.createElement('input');
  champFichier.type = 'file';
  champFichier.id = 'champ-fichier-sauvegarde';
  champFichier.accept = '.json,application/json';
  champFichier.hidden = true;

  const boutonImporter = bouton('bouton-importer', 'Importer', () => champFichier.click());
  const actions = element('div', 'actions');
  actions.append(bouton('bouton-exporter', 'Exporter', () => onExporter()), boutonImporter);

  const etat = element('p', 'etat-sauvegarde');
  etat.setAttribute('role', 'status');
  const erreurs = element('p', 'erreurs-sauvegarde');
  erreurs.setAttribute('role', 'alert');

  const resume = element('p', 'resume-import');
  resume.id = 'resume-import';
  const boutonAnnuler = bouton('bouton-annuler-import', 'Annuler', () => onAnnuler());
  boutonAnnuler.setAttribute('aria-describedby', resume.id); // lu avec le bouton quand il reçoit le focus
  const choix = element('div', 'actions');
  choix.append(bouton('bouton-confirmer-import', 'Confirmer', () => onConfirmer()), boutonAnnuler);
  const confirmation = element('div', 'confirmation-import');
  confirmation.append(resume, choix);

  panneau.append(
    element('h3', 'sauvegarde-titre', 'Sauvegarde'),
    element('p', 'mention', 'Le fichier contient les projets, les registres et les comptes rendus, jamais la clé API. Un import remplace tout.'),
    actions,
    champFichier,
    confirmation,
    etat,
    erreurs,
  );

  champFichier.addEventListener('change', async () => {
    const [fichier] = champFichier.files;
    if (!fichier) return;
    let texte;
    try {
      texte = await fichier.text();
    } catch {
      return afficherErreur(MESSAGE_LECTURE);
    } finally {
      champFichier.value = ''; // sinon, choisir deux fois le même fichier ne préviendrait pas la page
    }
    onFichier(texte);
  });

  // Un seul message à la fois ; sans argument, le panneau revient à son état de départ.
  function montrer({ message = '', erreur = '', question = '' } = {}) {
    etat.textContent = message;
    erreurs.textContent = erreur;
    resume.textContent = question;
    confirmation.hidden = question === '';
  }

  function afficherErreur(erreur) {
    montrer({ erreur });
  }

  montrer();

  return {
    element: panneau,
    reinitialiser: () => montrer(),
    afficherErreur,

    afficherImporte() {
      montrer({ message: MESSAGE_IMPORTE });
      boutonImporter.focus(); // « Confirmer », qui avait le focus, vient de disparaître
    },

    // anciens et nouveaux : { projets, elements, comptesRendus } en nombres.
    demanderConfirmation(anciens, nouveaux) {
      montrer({ question: `${resumer(anciens)} seront remplacés par ${resumer(nouveaux)}.` });
      boutonAnnuler.focus(); // le choix sans danger d'abord
    },

    placerFocus: () => boutonImporter.focus(),
  };
}

// Fait télécharger un texte : le navigateur l'enregistre comme s'il venait d'un lien.
export function telecharger(nom, texte) {
  const adresse = URL.createObjectURL(new Blob([texte], { type: 'application/json' }));
  const lien = document.createElement('a');
  lien.href = adresse;
  lien.download = nom;
  lien.click();
  setTimeout(() => URL.revokeObjectURL(adresse)); // libère la mémoire, une fois le téléchargement lancé
}

function resumer({ projets, elements, comptesRendus }) {
  return [
    `${projets} projet${pluriel(projets)}`,
    `${elements} élément${pluriel(elements)}`,
    `${comptesRendus} compte${pluriel(comptesRendus)} rendu${pluriel(comptesRendus)}`,
  ].join(', ');
}

function pluriel(nombre) {
  return nombre > 1 ? 's' : '';
}

function bouton(classe, texte, onClic) {
  const el = element('button', classe, texte);
  el.type = 'button';
  el.addEventListener('click', onClic);
  return el;
}

function element(balise, classe, texte = '') {
  const el = document.createElement(balise);
  el.className = classe;
  el.textContent = texte;
  return el;
}
