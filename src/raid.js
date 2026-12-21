// Règles métier du registre RAID d'un projet (Actions, Risques, Problèmes, Décisions),
// sans aucun accès à la page ni au stockage : chaque fonction reçoit la liste des éléments
// d'un projet et renvoie une nouvelle liste (l'ancienne n'est jamais modifiée).

export const TYPES = ['action', 'risque', 'probleme', 'decision'];
export const PREFIXES = { action: 'ACT', risque: 'RSK', probleme: 'PB', decision: 'DEC' };

// Id du prochain élément de ce type : préfixe du type + (plus grand numéro existant de ce type + 1).
// On part du plus grand numéro plutôt que du nombre d'éléments : ainsi, un id n'est jamais donné deux fois.
export function prochainId(elements, type) {
  const prefixe = PREFIXES[type];
  const numeros = elements
    .filter((element) => element.type === type)
    .map((element) => Number(element.id.slice(prefixe.length + 1)));
  return `${prefixe}-${Math.max(0, ...numeros) + 1}`;
}
