// Listes de valeurs partagées (formulaires + contrôles serveur).

/** Niveaux d'étude, du plus bas au plus élevé (l'ordre sert à la comparaison). */
export const NIVEAUX_ETUDE = [
  "9ème année de base",
  "1ère année secondaire",
  "2ème année secondaire",
  "3ème année secondaire",
  "4ème année secondaire",
  "Baccalauréat",
  "Bac + 2",
  "Licence",
  "Master",
] as const;

export const ETATS_CIVILS = ["Célibataire", "Marié(e)", "Divorcé(e)", "Veuf(ve)"] as const;

export const MOTIFS_REFUS = ["Dossier incomplet", "Niveau insuffisant", "Autre"] as const;

/**
 * Compare le niveau de l'étudiant au niveau requis par la formation.
 * "ok" = suffisant, "insuffisant", ou "inconnu" si l'un des niveaux n'est pas dans la liste.
 */
export function comparerNiveau(niveauEtudiant: string, niveauRequis: string): "ok" | "insuffisant" | "inconnu" {
  const a = NIVEAUX_ETUDE.indexOf(niveauEtudiant as (typeof NIVEAUX_ETUDE)[number]);
  const b = NIVEAUX_ETUDE.indexOf(niveauRequis as (typeof NIVEAUX_ETUDE)[number]);
  if (a < 0 || b < 0) return "inconnu";
  return a >= b ? "ok" : "insuffisant";
}

/** Créneaux horaires de l'emploi du temps (1 h 30 chacun). */
export const CRENEAUX = [
  { debut: "08:30", fin: "10:00" },
  { debut: "10:15", fin: "11:45" },
  { debut: "13:00", fin: "14:30" },
  { debut: "14:45", fin: "16:15" },
] as const;

export const JOURS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"] as const;

export const MOIS = [
  "janvier", "février", "mars", "avril", "mai", "juin",
  "juillet", "août", "septembre", "octobre", "novembre", "décembre",
] as const;

/** Durée d'une séance en heures ("08:30" → "10:00" = 1,5). */
export function dureeHeures(debut: string, fin: string) {
  const [h1, m1] = debut.split(":").map(Number);
  const [h2, m2] = fin.split(":").map(Number);
  return (h2 * 60 + m2 - (h1 * 60 + m1)) / 60;
}
