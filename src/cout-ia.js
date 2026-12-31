// Coût estimé d'un appel, à partir des jetons comptés par l'API (champ « usage » de la réponse).
// Tarifs en dollars par million de jetons : le seul endroit où ils sont écrits. À revoir de temps en temps :
// https://platform.claude.com/docs/en/about-claude/pricing
export const TARIFS = {
  releveLe: '2026-12-30',
  modeles: {
    // Haiku coûte plus cher quand la demande dépasse 100 000 jetons envoyés.
    'claude-haiku-5-5': { entree: 0.1, sortie: 0.5, auDela: { seuil: 100_000, entree: 0.5, sortie: 2.5 } },
    'claude-sonnet-5-6': { entree: 2, sortie: 10 },
  },
};

// Renvoie { envoyes, recus, dollars }, ou null si l'API n'a pas donné de nombres utilisables.
export function calculerCout(modele, usage) {
  const envoyes = usage?.input_tokens;
  const recus = usage?.output_tokens;
  if (!Number.isFinite(envoyes) || !Number.isFinite(recus)) return null;

  const { auDela, ...base } = TARIFS.modeles[modele];
  const tarif = auDela && envoyes > auDela.seuil ? auDela : base;
  return { envoyes, recus, dollars: (envoyes * tarif.entree + recus * tarif.sortie) / 1_000_000 };
}

// Deux chiffres significatifs : 0,0008 $ reste lisible, là où deux décimales afficheraient 0,00 $.
export function resumerCout({ envoyes, recus, dollars }) {
  const nombre = (valeur) => valeur.toLocaleString('fr-FR');
  const montant = dollars.toLocaleString('fr-FR', { maximumSignificantDigits: 2 });
  return `Jetons envoyés : ${nombre(envoyes)} · reçus : ${nombre(recus)} · coût estimé : ${montant} $`;
}
