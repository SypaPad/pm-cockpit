// Aucun appel réel : fetch est toujours un faux. Aucune vraie clé : seulement « cle-de-test ».
import { describe, expect, test, vi } from 'vitest';
import { ADRESSE_API, appelerIA, MESSAGES_APPEL } from '../src/appel-ia.js';

const CLE = 'cle-de-test';
const corps = { model: 'claude-haiku-5-5', messages: [] };

const reponseHttp = (statut, contenu) =>
  new Response(typeof contenu === 'string' ? contenu : JSON.stringify(contenu), { status: statut });
const erreurApi = (statut, type, message = '', details = undefined) =>
  reponseHttp(statut, { type: 'error', error: { type, message, details } });
const appeler = (fetch, cle = CLE) => appelerIA({ cle, corps, fetch });

test('la requête part vers l’API Anthropic, avec les bons en-têtes et le corps reçu', async () => {
  const fetch = vi.fn(async () => reponseHttp(200, { stop_reason: 'end_turn' }));
  expect(await appeler(fetch)).toEqual({ reponse: { stop_reason: 'end_turn' }, erreur: null });

  expect(fetch).toHaveBeenCalledOnce();
  const [adresse, options] = fetch.mock.calls[0];
  expect(adresse).toBe('https://api.anthropic.com/v1/messages');
  expect(ADRESSE_API).toBe(adresse);
  expect(options.method).toBe('POST');
  expect(Object.fromEntries(options.headers)).toEqual({
    'x-api-key': CLE,
    'anthropic-version': '2026-10-21',
    'anthropic-dangerous-direct-browser-access': 'true',
    'content-type': 'application/json',
  });
  expect(JSON.parse(options.body)).toEqual(corps);
  expect(options.body).not.toContain(CLE);
  expect(options.redirect).toBe('error'); // la clé ne suit jamais une redirection vers un autre site
  expect(options.signal).toBeInstanceOf(AbortSignal);
});

describe('erreurs', () => {
  test.each([
    ['clé fausse', erreurApi(401, 'authentication_error', `invalid x-api-key ${CLE}`), 'cle'],
    ['navigateur interdit', erreurApi(401, 'authentication_error', 'CORS requests are not allowed for this Organization because of its settings'), 'navigateur'],
    ['clé sans droit', erreurApi(403, 'permission_error'), 'droit'],
    ['facturation', erreurApi(402, 'billing_error'), 'credit'],
    ['limite du workspace', erreurApi(400, 'invalid_request_error', 'You have reached your specified workspace API usage limits.'), 'credit'],
    ['crédits épuisés', erreurApi(400, 'invalid_request_error', 'Your credit balance is too low to access the Anthropic API.'), 'credit'],
    ['plafond du compte', erreurApi(429, 'rate_limit_error', '', { error_code: 'enforced_spend_limit_reached' }), 'credit'],
    ['trop de requêtes', erreurApi(429, 'rate_limit_error'), 'surcharge'],
    ['service surchargé', erreurApi(529, 'overloaded_error'), 'surcharge'],
    ['service indisponible', reponseHttp(503, '<html>'), 'surcharge'],
    ['texte trop long', erreurApi(413, 'request_too_large'), 'tropLong'],
  ])('%s', async (_nom, http, message) => {
    expect(await appeler(async () => http)).toEqual({ reponse: null, erreur: MESSAGES_APPEL[message] });
  });

  test.each([
    [400, erreurApi(400, 'invalid_request_error', `détail avec ${CLE}`)],
    [500, reponseHttp(500, 'pas du JSON')],
    [500, reponseHttp(500, 'null')],
  ])('autre erreur %i : le code est donné, jamais le message de l’API ni la clé', async (statut, http) => {
    const { reponse, erreur } = await appeler(async () => http);
    expect(reponse).toBeNull();
    expect(erreur).toBe(MESSAGES_APPEL.autre(statut));
    expect(erreur).toContain(String(statut));
    expect(erreur).not.toContain(CLE);
  });

  test('réseau coupé', async () => {
    const resultat = await appeler(async () => {
      throw new TypeError('Failed to fetch');
    });
    expect(resultat).toEqual({ reponse: null, erreur: MESSAGES_APPEL.reseau });
  });

  test('délai dépassé', async () => {
    const resultat = await appeler(async () => {
      throw new DOMException('trop long', 'TimeoutError');
    });
    expect(resultat).toEqual({ reponse: null, erreur: MESSAGES_APPEL.delai });
  });

  test('réponse 200 qui n’est pas du JSON', async () => {
    expect(await appeler(async () => reponseHttp(200, '<html>'))).toEqual({ reponse: null, erreur: MESSAGES_APPEL.illisible });
  });

  test('clé avec un caractère impossible : dite refusée, et rien n’est envoyé', async () => {
    const fetch = vi.fn();
    expect(await appeler(fetch, 'clé→test')).toEqual({ reponse: null, erreur: MESSAGES_APPEL.cle });
    expect(fetch).not.toHaveBeenCalled();
  });

  test('aucun nouvel essai automatique', async () => {
    const fetch = vi.fn(async () => erreurApi(529, 'overloaded_error'));
    await appeler(fetch);
    expect(fetch).toHaveBeenCalledOnce();
  });
});
