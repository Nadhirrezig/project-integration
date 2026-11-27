"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { formatMontant } from "@/lib/format";
import { heuresAssurees } from "@/lib/paie";
import { prisma } from "@/lib/prisma";
import { MOIS } from "@/lib/referentiels";
import type { ActionResult } from "@/lib/action-result";

/** R9 : montant = heures assurées dans le mois × taux horaire fixé par le centre (Parametre). */
export async function calculerPaie(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireSession();
  const mois = Number(formData.get("mois"));
  const annee = Number(formData.get("annee"));
  if (!Number.isInteger(mois) || mois < 1 || mois > 12 || !Number.isInteger(annee) || annee < 2000 || annee > 2100) {
    return { success: false, message: "Mois ou année invalide" };
  }

  const parametre = await prisma.parametre.findUnique({ where: { id: 1 } });
  if (!parametre) return { success: false, message: "Le taux horaire n'est pas défini (page Paramètres)" };

  // Enseignants validés + ceux qui ont eu des séances ce mois-là
  const enseignants = await prisma.enseignant.findMany({
    where: { demandesEnseignement: { some: { etat: "ACCEPTEE" } } },
    select: { id: true },
  });

  let total = 0;
  for (const { id } of enseignants) {
    const { heures } = await heuresAssurees(id, mois, annee);
    const montant = Math.round(heures * parametre.tauxHoraire * 1000) / 1000;
    total += montant;
    const data = { nbHeures: heures, tauxHoraire: parametre.tauxHoraire, montant, dateCalcul: new Date() };
    await prisma.paie.upsert({
      where: { enseignantId_mois_annee: { enseignantId: id, mois, annee } },
      update: data,
      create: { enseignantId: id, mois, annee, ...data },
    });
  }

  revalidatePath("/paie", "layout");
  revalidatePath("/enseignants", "layout");
  return {
    success: true,
    message: `Paie de ${MOIS[mois - 1]} ${annee} calculée pour ${enseignants.length} enseignant(s) — total ${formatMontant(total)}`,
  };
}

export async function supprimerPaie(id: number): Promise<ActionResult> {
  await requireSession();
  await prisma.paie.delete({ where: { id } });
  revalidatePath("/paie", "layout");
  return { success: true, message: "Ligne de paie supprimée" };
}
