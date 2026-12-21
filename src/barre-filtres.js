// Barre de tri et de filtres au-dessus de la liste.
// Comme le formulaire, elle ne décide rien : elle prévient l'application à chaque changement.
import { LIBELLES_METEO, METEOS } from './projets.js';
import { LIBELLES_TRI, TRIS, TRI_PAR_DEFAUT } from './tri-filtres.js';

// onChanger({ tri, meteo, pm }) : appelé dès qu'une des trois listes change.
export function creerBarreFiltres({ onChanger }) {
  const barre = element('div', 'barre-filtres');

  const listes = {
    tri: liste('tri', TRIS.map((tri) => [tri, LIBELLES_TRI[tri]])),
    meteo: liste('meteo', [['', 'Toutes'], ...METEOS.map((meteo) => [meteo, LIBELLES_METEO[meteo]])]),
    pm: liste('pm', [['', 'Tous']]),
  };
  listes.tri.value = TRI_PAR_DEFAUT;

  barre.append(
    ligne(listes.tri, 'Trier par'),
    ligne(listes.meteo, 'Météo'),
    ligne(listes.pm, 'PM'),
  );

  // « change » se déclenche quand l'utilisateur choisit une autre option.
  for (const liste of Object.values(listes)) {
    liste.addEventListener('change', () => onChanger(lire()));
  }

  function lire() {
    return { tri: listes.tri.value, meteo: listes.meteo.value, pm: listes.pm.value };
  }

  return {
    element: barre,
    lire,

    // Remplace les noms proposés dans le filtre PM. Le choix en cours est gardé s'il existe encore,
    // sinon le filtre revient à « Tous ».
    mettreAJourPms(pms) {
      const choix = listes.pm.value;
      listes.pm.replaceChildren(...[['', 'Tous'], ...pms.map((pm) => [pm, pm])].map(option));
      listes.pm.value = pms.includes(choix) ? choix : '';
    },
  };
}

function liste(nom, valeurs) {
  const select = document.createElement('select');
  select.id = `filtre-${nom}`;
  select.name = nom;
  select.append(...valeurs.map(option));
  return select;
}

// Le nom du PM est posé avec textContent : du HTML dans un nom reste du texte.
function option([valeur, libelle]) {
  const el = element('option', '', libelle);
  el.value = valeur;
  return el;
}

function ligne(champ, libelle) {
  const conteneur = element('div', 'filtre');
  const etiquette = element('label', '', libelle);
  etiquette.htmlFor = champ.id;
  conteneur.append(etiquette, champ);
  return conteneur;
}

function element(balise, classe, texte = '') {
  const el = document.createElement(balise);
  if (classe) el.className = classe;
  el.textContent = texte;
  return el;
}
