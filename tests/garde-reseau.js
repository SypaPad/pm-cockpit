// Chargé avant chaque fichier de test (voir vitest.config.js) : tout appel réseau oublié échoue aussitôt.
// Un test qui a besoin de fetch le remplace par un faux ; la vraie API n'est donc jamais appelée.
globalThis.fetch = () => {
  throw new Error('Appel réseau interdit dans les tests : utiliser un faux appel.');
};
