// Règles des comptes rendus gardés, sans accès à la page ni au stockage.
// Un compte rendu : { id: 'CR-1', date: 'AAAA-MM-JJ', texte, propositions: [entrée, …] }.
// Une entrée : { proposition, sort } avec la proposition telle que l'IA l'a faite, et selon le sort :
// - 'en-attente' ; 'rejetee' ;
// - 'acceptee' : idElement (créé ou modifié) et corrigee (true si des valeurs ont été changées avant l'accord) ;
// - 'refusee' : motif du refus par le contrôle.

// Tous les comptes rendus : { [id du projet]: [compte rendu, …] }, dans l'ordre des analyses.
export function comptesRendusDuProjet(comptesRendus, idProjet) {
  return Object.hasOwn(comptesRendus, idProjet) ? comptesRendus[idProjet] : [];
}

export function ajouterCompteRendu(liste, { date, texte, propositions, refusees }) {
  const dernier = Math.max(0, ...liste.map((compteRendu) => Number(compteRendu.id.slice('CR-'.length))));
  const nouveau = {
    id: `CR-${dernier + 1}`,
    date,
    texte,
    propositions: [
      ...propositions.map((proposition) => ({ proposition, sort: 'en-attente' })),
      ...refusees.map(({ proposition, motif }) => ({ proposition, sort: 'refusee', motif })),
    ],
  };
  return [...liste, nouveau];
}

// Du plus récent au plus ancien ; à date égale, le dernier analysé d'abord (le tri garde l'ordre des égaux).
export function trierComptesRendus(liste) {
  return liste.toReversed().sort((a, b) => b.date.localeCompare(a.date));
}

// La proposition visée si elle est encore en attente, sinon null.
export function entreeEnAttente(liste, idCompteRendu, position) {
  const entree = liste.find((compteRendu) => compteRendu.id === idCompteRendu)?.propositions[position];
  return entree?.sort === 'en-attente' ? entree : null;
}

// Renvoie la nouvelle liste, ou null si la proposition n'est plus en attente : elle n'est jamais traitée deux fois.
export function changerSort(liste, idCompteRendu, position, suite) {
  const entree = entreeEnAttente(liste, idCompteRendu, position);
  if (!entree) return null;
  return liste.map((compteRendu) =>
    compteRendu.id === idCompteRendu
      ? { ...compteRendu, propositions: compteRendu.propositions.with(position, { ...entree, ...suite }) }
      : compteRendu,
  );
}
