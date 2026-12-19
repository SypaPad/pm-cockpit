import { afficherAccueil } from './accueil.js';
import { afficherPortefeuille } from './portefeuille.js';
import { charger } from './stockage.js';

const app = document.getElementById('app');
afficherAccueil(app);

const zonePortefeuille = document.createElement('section');
app.append(zonePortefeuille);

const { projets, ecartes } = charger();
afficherPortefeuille(zonePortefeuille, projets, ecartes);
