// @vitest-environment jsdom
// La CSP (Content Security Policy) dit au navigateur ce que la page a le droit de charger et de contacter.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { ADRESSE_API } from '../src/appel-ia.js';

const page = new DOMParser().parseFromString(readFileSync('index.html', 'utf8'), 'text/html');
const balise = page.querySelector('meta[http-equiv="Content-Security-Policy"]');
const regles = Object.fromEntries(
  (balise?.content ?? '').split(';').map((regle) => {
    const [nom, ...valeurs] = regle.trim().split(/\s+/);
    return [nom, valeurs.join(' ')];
  }),
);

test('la page ne peut contacter que l’API Anthropic', () => {
  expect(regles['connect-src']).toBe(new URL(ADRESSE_API).origin);
});

test('tout est interdit par défaut ; scripts et styles viennent seulement du site', () => {
  expect(regles['default-src']).toBe("'none'");
  expect(regles['script-src']).toBe("'self'");
  expect(regles['style-src']).toBe("'self'");
  expect(regles['form-action']).toBe("'none'");
  expect(regles['base-uri']).toBe("'none'");
});

test('la règle est lue avant tout fichier chargé par la page', () => {
  const premier = page.querySelector('link, script');
  expect(balise.compareDocumentPosition(premier) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});
