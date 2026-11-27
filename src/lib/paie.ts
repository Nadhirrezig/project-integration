import { prisma } from "@/lib/prisma";
import { dureeHeures } from "@/lib/referentiels";

/** Bornes [début, fin[ d'un mois en UTC (colonnes @db.Date). */
export function bornesMois(mois: number, annee: number) {
  return { debut: new Date(Date.UTC(annee, mois - 1, 1)), fin: new Date(Date.UTC(annee, mois, 1)) };
}

/**
 * R9 : séances d'un enseignant pour un mois, avec le statut assurée / absent.
 * Seules les séances assurées (sans absence de l'enseignant) sont payées.
 */
export async function seancesDuMois(enseignantId: number, mois: number, annee: number) {
  const { debut, fin } = bornesMois(mois, annee);
  const seances = await prisma.seance.findMany({
    where: { enseignantId, date: { gte: debut, lt: fin } },
    include: { matiere: true, formation: true, absenceEnseignant: true },
    orderBy: [{ date: "asc" }, { heureDebut: "asc" }],
  });
  return seances.map((s) => ({
    id: s.id,
    date: s.date,
    horaire: `${s.heureDebut} – ${s.heureFin}`,
    matiere: s.matiere.nom,
    formation: s.formation.code,
    duree: dureeHeures(s.heureDebut, s.heureFin),
    assuree: !s.absenceEnseignant,
  }));
}

export async function heuresAssurees(enseignantId: number, mois: number, annee: number) {
  const seances = await seancesDuMois(enseignantId, mois, annee);
  return {
    heures: seances.filter((s) => s.assuree).reduce((t, s) => t + s.duree, 0),
    nbSeances: seances.filter((s) => s.assuree).length,
    nbAbsences: seances.filter((s) => !s.assuree).length,
  };
}
