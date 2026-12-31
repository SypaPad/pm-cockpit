// Contrôle de la réponse de l'IA : tout ce qui vient de l'extérieur est vérifié ici, avant d'être affiché.
// Fonction pure : ni page, ni stockage, ni appel réseau ; le registre reçu n'est jamais modifié.
import { CHAMPS, CHAMPS_PAR_OPERATION, STATUTS_PERMIS } from './contrat-ia.js';
import { TYPES } from './raid.js';

// Toute la réponse est refusée.
export const MESSAGES_REPONSE = {
  coupee: 'Réponse coupée avant la fin : aucune proposition n’a été retenue.',
  refus: 'Le modèle a refusé de répondre à cette demande.',
  inachevee: 'Le modèle n’a pas terminé sa réponse normalement : aucune proposition n’a été retenue.',
  vide: 'La réponse de l’IA est vide.',
  pasJson: 'La réponse de l’IA est illisible (JSON attendu).',
  sansListe: 'La réponse de l’IA ne contient pas de liste de propositions.',
};

// Une seule proposition est refusée, avec son motif.
export const MOTIFS = {
  pasObjet: 'Proposition illisible.',
  champManquant: (champ) => `Champ manquant : ${champ}.`,
  champInconnu: (champ) => `Champ inconnu : ${champ}.`,
  pasTexte: (champ) => `Le champ ${champ} doit être un texte ou null.`,
  obligatoire: (champ) => `Champ obligatoire vide : ${champ}.`,
  doitEtreNull: (champ) => `Le champ ${champ} n’est pas permis pour cette opération.`,
  operation: 'Opération inconnue.',
  type: 'Type inconnu.',
  statut: 'Statut non permis pour cette opération.',
  creationClose: 'Seule une décision peut être créée déjà close.',
  date: 'Échéance invalide : vraie date au format AAAA-MM-JJ attendue.',
  idInconnu: (id) => `${id} n’existe pas dans le registre de ce projet.`,
  dejaClos: (id) => `${id} est déjà clos.`,
  dejaVise: (id) => `${id} est déjà visé par une autre proposition.`,
  sansChangement: 'Cette mise à jour ne change rien.',
};

// reponse : l'objet renvoyé par l'API ; elements : le registre du projet.
// Renvoie { propositions, refusees: [{ proposition, motif }], erreur } ; erreur = null si la réponse est lisible.
export function verifierReponse(reponse, elements) {
  const { liste, erreur } = lirePropositions(reponse);
  if (erreur) return { propositions: [], refusees: [], erreur };

  const propositions = [];
  const refusees = [];
  for (const recue of liste) {
    const proposition = normaliser(recue);
    const motif = motifDeRefus(proposition, elements, propositions);
    if (motif) refusees.push({ proposition: recue, motif });
    else propositions.push(proposition);
  }
  return { propositions, refusees, erreur: null };
}

// Motif de refus d'une seule proposition, ou null si elle est acceptable. Sert à la réception de la réponse,
// puis de nouveau quand l'utilisateur accepte : le registre a pu changer entre-temps.
export function motifDeRefus(proposition, elements, retenues = []) {
  return motifDeForme(proposition) ?? motifMetier(proposition, elements, retenues);
}

// La raison d'arrêt est lue avant le contenu : seule « end_turn » garantit une réponse complète.
function lirePropositions(reponse) {
  if (!estObjet(reponse)) return { erreur: MESSAGES_REPONSE.vide };
  if (reponse.stop_reason === 'max_tokens') return { erreur: MESSAGES_REPONSE.coupee };
  if (reponse.stop_reason === 'refusal') return { erreur: MESSAGES_REPONSE.refus };
  if (reponse.stop_reason !== 'end_turn') return { erreur: MESSAGES_REPONSE.inachevee };

  // Le premier bloc peut être une réflexion du modèle : on cherche le bloc de texte.
  const blocs = Array.isArray(reponse.content) ? reponse.content : [];
  const texte = blocs.find((bloc) => bloc?.type === 'text')?.text;
  if (typeof texte !== 'string' || texte.trim() === '') return { erreur: MESSAGES_REPONSE.vide };

  let donnees;
  try {
    donnees = JSON.parse(texte);
  } catch {
    return { erreur: MESSAGES_REPONSE.pasJson };
  }
  if (!Array.isArray(donnees?.propositions)) return { erreur: MESSAGES_REPONSE.sansListe };
  return { liste: donnees.propositions, erreur: null };
}

function estObjet(valeur) {
  return typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur);
}

// Corrige seulement ce qui est sans ambiguïté : espaces autour, texte vide = null, et majuscules des valeurs
// fixes (la documentation de l'API prévient que certains modèles, dont Haiku 5.5, peuvent les changer).
function normaliser(recue) {
  if (!estObjet(recue)) return recue;
  const proposition = { ...recue };
  for (const champ of CHAMPS) {
    if (typeof proposition[champ] !== 'string') continue;
    proposition[champ] = proposition[champ].trim() || null;
  }
  for (const champ of ['operation', 'type', 'statut']) {
    if (typeof proposition[champ] === 'string') proposition[champ] = proposition[champ].toLowerCase();
  }
  return proposition;
}

// Forme : vérifiable sans connaître le registre. Renvoie un motif de refus, ou null.
export function motifDeForme(proposition) {
  if (!estObjet(proposition)) return MOTIFS.pasObjet;

  const manquant = CHAMPS.find((champ) => !Object.hasOwn(proposition, champ));
  if (manquant) return MOTIFS.champManquant(manquant);
  const inconnu = Object.keys(proposition).find((champ) => !CHAMPS.includes(champ));
  if (inconnu) return MOTIFS.champInconnu(inconnu);

  const { operation, type, statut, echeance } = proposition;
  if (!Object.hasOwn(CHAMPS_PAR_OPERATION, operation)) return MOTIFS.operation;

  for (const [champ, attente] of Object.entries(CHAMPS_PAR_OPERATION[operation])) {
    const valeur = proposition[champ];
    if (valeur !== null && typeof valeur !== 'string') return MOTIFS.pasTexte(champ);
    if (attente === 'obligatoire' && valeur === null) return MOTIFS.obligatoire(champ);
    if (attente === 'null' && valeur !== null) return MOTIFS.doitEtreNull(champ);
  }

  if (type !== null && !TYPES.includes(type)) return MOTIFS.type;
  if (statut !== null && !STATUTS_PERMIS[operation].includes(statut)) return MOTIFS.statut;
  if (operation === 'creer' && statut === 'clos' && type !== 'decision') return MOTIFS.creationClose;
  if (echeance !== null && !estVraieDate(echeance)) return MOTIFS.date;
  return null;
}

// '2027-02-30' a la bonne forme mais n'existe pas : JavaScript la refuse, ou la décale au 2 mars.
// Relire la date obtenue et la comparer au texte reçu couvre les deux cas.
export function estVraieDate(texte) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texte)) return false;
  const date = new Date(`${texte}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(texte);
}

// Sens : il faut le registre du projet et les propositions déjà retenues.
function motifMetier(proposition, elements, retenues) {
  const { operation, id } = proposition;
  if (operation === 'creer') return null;

  const element = elements.find((candidat) => candidat.id === id);
  if (!element) return MOTIFS.idInconnu(id);
  if (element.statut === 'clos') return MOTIFS.dejaClos(id);
  if (retenues.some((retenue) => retenue.id === id)) return MOTIFS.dejaVise(id);
  if (operation === 'mettre_a_jour' && !changeQuelqueChose(proposition, element)) return MOTIFS.sansChangement;
  return null;
}

function changeQuelqueChose(proposition, element) {
  return ['intitule', 'porteur', 'echeance', 'statut'].some(
    (champ) => proposition[champ] !== null && proposition[champ] !== element[champ],
  );
}
