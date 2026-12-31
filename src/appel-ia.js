// Appel à l'API Anthropic : le seul fichier qui envoie la clé, et seulement à cette adresse.
// Ni la clé ni le message d'erreur de l'API ne sont affichés ou écrits dans la console.
export const ADRESSE_API = 'https://api.anthropic.com/v1/messages';
const VERSION_API = '2026-10-21';
const DELAI_MAX_MS = 120_000;

export const MESSAGES_APPEL = {
  cle: 'Clé API refusée : elle est fausse, expirée ou révoquée. À vérifier dans les Réglages.',
  droit: 'Cette clé API n’a pas le droit de faire cette demande. À vérifier dans la Console Anthropic.',
  navigateur: 'Ce compte Anthropic interdit les appels depuis un navigateur.',
  credit: 'Crédits épuisés ou limite de dépense atteinte : à vérifier dans la Console Anthropic.',
  surcharge: 'Trop de demandes ou service surchargé : réessayer dans quelques minutes.',
  tropLong: 'Compte rendu trop long pour être analysé.',
  reseau: 'API Anthropic injoignable : vérifier la connexion Internet, puis réessayer.',
  delai: 'Pas de réponse après 2 minutes : appel abandonné. Il a pu être facturé.',
  illisible: 'Réponse illisible de l’API Anthropic.',
  autre: (statut) => `L’API Anthropic a renvoyé une erreur (code ${statut}).`,
};

// Renvoie toujours { reponse, erreur }, sans jamais lever d'exception : l'un des deux est null.
// fetch est un paramètre pour que les tests le remplacent par un faux. Aucun nouvel essai automatique.
export async function appelerIA({ cle, corps, fetch = globalThis.fetch }) {
  let headers;
  try {
    headers = new Headers({
      'x-api-key': cle,
      'anthropic-version': VERSION_API,
      'content-type': 'application/json',
      // Sans cet en-tête, l'API refuse les appels venant d'un navigateur (décision D5).
      'anthropic-dangerous-direct-browser-access': 'true',
    });
  } catch {
    return echec(MESSAGES_APPEL.cle); // un caractère interdit dans la clé, souvent un mauvais copier-coller
  }

  try {
    const http = await fetch(ADRESSE_API, {
      method: 'POST',
      headers,
      body: JSON.stringify(corps),
      redirect: 'error', // la clé ne doit pas suivre une redirection vers une autre adresse
      signal: AbortSignal.timeout(DELAI_MAX_MS),
    });
    if (!http.ok) return echec(await messageErreur(http));
    return { reponse: await http.json(), erreur: null };
  } catch (erreur) {
    if (erreur?.name === 'TimeoutError') return echec(MESSAGES_APPEL.delai);
    if (erreur instanceof SyntaxError) return echec(MESSAGES_APPEL.illisible); // du texte qui n'est pas du JSON
    return echec(MESSAGES_APPEL.reseau);
  }
}

const echec = (erreur) => ({ reponse: null, erreur });

async function messageErreur(http) {
  const contenu = await http.json().catch(() => null);
  const message = String(contenu?.error?.message ?? '');

  if (http.status === 402 || estLimiteDeDepense(http.status, contenu, message)) return MESSAGES_APPEL.credit;
  if (http.status === 401) return message.startsWith('CORS') ? MESSAGES_APPEL.navigateur : MESSAGES_APPEL.cle;
  if (http.status === 403) return MESSAGES_APPEL.droit;
  if (http.status === 413) return MESSAGES_APPEL.tropLong;
  if ([429, 503, 529].includes(http.status)) return MESSAGES_APPEL.surcharge;
  return MESSAGES_APPEL.autre(http.status);
}

// L'API n'a pas de code propre pour la limite fixée dans la Console : c'est une erreur 400 ordinaire,
// reconnaissable seulement au début de son message (documentation « Rate limits »).
function estLimiteDeDepense(statut, contenu, message) {
  if (contenu?.error?.details?.error_code === 'enforced_spend_limit_reached') return true;
  return statut === 400 && /^You have reached your specified|credit balance/i.test(message);
}
