"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSession } from "@/lib/auth";
import { aujourdhuiUTC, depuisInputDate, formatDate } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { CRENEAUX } from "@/lib/referentiels";
import type { ActionResult } from "@/lib/action-result";

function rafraichir(seanceId?: number) {
  revalidatePath("/emploi-du-temps", "layout");
  revalidatePath("/absences");
  revalidatePath("/paie", "layout");
  revalidatePath("/");
  if (seanceId) revalidatePath(`/emploi-du-temps/seance/${seanceId}`);
}

// ───────── Planification d'une séance ─────────

const seanceSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide"),
  heureDebut: z.enum(CRENEAUX.map((c) => c.debut) as [string, ...string[]], { error: "Créneau invalide" }),
  matiereId: z.coerce.number().int().positive("Veuillez choisir une matière"),
  salle: z.string().trim().min(2, "La salle est obligatoire"),
});

export async function creerSeance(formationId: number, _prev: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireSession();
  const fields = {
    date: String(formData.get("date") ?? ""),
    heureDebut: String(formData.get("heureDebut") ?? ""),
    matiereId: String(formData.get("matiereId") ?? ""),
    salle: String(formData.get("salle") ?? ""),
  };
  const parsed = seanceSchema.safeParse({ ...fields, matiereId: fields.matiereId || "0" });
  if (!parsed.success) {
    return { success: false, message: "Veuillez corriger les erreurs du formulaire", errors: z.flattenError(parsed.error).fieldErrors, fields };
  }
  const { heureDebut, matiereId, salle } = parsed.data;
  const date = depuisInputDate(parsed.data.date);
  const heureFin = CRENEAUX.find((c) => c.debut === heureDebut)!.fin;
  const erreur = (message: string): ActionResult => ({ success: false, message, fields });

  if (date.getUTCDay() === 0) return erreur("Aucune séance n'est planifiée le dimanche");

  // La date doit appartenir à une semaine de la formation (R4/R5)
  const semaine = await prisma.semaine.findFirst({ where: { formationId, dateDebut: { lte: date }, dateFin: { gte: date } } });
  if (!semaine) return erreur("Cette date est en dehors de la période de la formation");

  // La matière doit faire partie de la formation et avoir un enseignant (R6a)
  const matiere = await prisma.matiere.findFirst({
    where: { id: matiereId, modules: { some: { module: { formationId } } } },
    include: { enseignant: true },
  });
  if (!matiere) return erreur("Cette matière ne fait pas partie de la formation");
  if (!matiere.enseignant) return erreur(`« ${matiere.nom} » n'a pas d'enseignant affecté`);

  // R6b : une matière au plus une fois par jour pour une même formation
  if (await prisma.seance.findFirst({ where: { formationId, matiereId, date } })) {
    return erreur(`« ${matiere.nom} » est déjà planifiée le ${formatDate(date)} pour cette formation (règle R6b)`);
  }
  // Créneau libre pour la formation, l'enseignant et la salle
  if (await prisma.seance.findFirst({ where: { formationId, date, heureDebut } })) {
    return erreur("La formation a déjà une séance sur ce créneau");
  }
  if (await prisma.seance.findFirst({ where: { enseignantId: matiere.enseignant.id, date, heureDebut } })) {
    return erreur(`${matiere.enseignant.prenom} ${matiere.enseignant.nom} a déjà une séance sur ce créneau`);
  }
  if (await prisma.seance.findFirst({ where: { salle: { equals: salle, mode: "insensitive" }, date, heureDebut } })) {
    return erreur(`La salle ${salle} est déjà occupée sur ce créneau`);
  }

  await prisma.seance.create({
    data: { date, heureDebut, heureFin, salle, formationId, semaineId: semaine.id, matiereId, enseignantId: matiere.enseignant.id },
  });
  rafraichir();
  return { success: true, message: `Séance de « ${matiere.nom} » planifiée le ${formatDate(date)} à ${heureDebut}` };
}

export async function supprimerSeance(id: number): Promise<ActionResult> {
  await requireSession();
  const s = await prisma.seance.findUnique({
    where: { id },
    include: { journal: true, absenceEnseignant: true, _count: { select: { absencesEtudiants: true } } },
  });
  if (!s) return { success: false, message: "Séance introuvable" };
  if (s.journal || s.absenceEnseignant || s._count.absencesEtudiants > 0) {
    return { success: false, message: "Impossible de supprimer : la séance a déjà un journal de classe ou des absences" };
  }
  await prisma.seance.delete({ where: { id } });
  rafraichir();
  return { success: true, message: "Séance supprimée", redirectTo: `/emploi-du-temps?formation=${s.formationId}&semaine=${s.semaineId}` };
}

/** Le journal et l'appel ne concernent que les séances déjà commencées (aujourd'hui ou avant). */
async function seancePassee(id: number) {
  const s = await prisma.seance.findUnique({ where: { id } });
  if (!s) return { erreur: "Séance introuvable" } as const;
  if (s.date > aujourdhuiUTC()) return { erreur: "Cette séance n'a pas encore eu lieu" } as const;
  return { seance: s } as const;
}

// ───────── Journal de classe ─────────

export async function enregistrerJournal(seanceId: number, _prev: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireSession();
  const fields = {
    leconId: String(formData.get("leconId") ?? ""),
    contenu: String(formData.get("contenu") ?? ""),
    observation: String(formData.get("observation") ?? ""),
  };
  const parsed = z
    .object({
      leconId: z.string(),
      contenu: z.string().trim().min(5, "Décrivez le contenu traité (au moins 5 caractères)"),
      observation: z.string().trim(),
    })
    .safeParse(fields);
  if (!parsed.success) {
    return { success: false, message: "Veuillez corriger les erreurs du formulaire", errors: z.flattenError(parsed.error).fieldErrors, fields };
  }
  const r = await seancePassee(seanceId);
  if ("erreur" in r) return { success: false, message: r.erreur!, fields };

  let leconId: number | null = null;
  if (parsed.data.leconId && parsed.data.leconId !== "aucune") {
    const lecon = await prisma.lecon.findFirst({ where: { id: Number(parsed.data.leconId), matiereId: r.seance!.matiereId } });
    if (!lecon) return { success: false, message: "Cette leçon n'appartient pas à la matière de la séance", fields };
    leconId = lecon.id;
  }
  const data = { leconId, contenu: parsed.data.contenu, observation: parsed.data.observation };
  await prisma.journalClasse.upsert({ where: { seanceId }, update: data, create: { seanceId, ...data } });
  rafraichir(seanceId);
  return { success: true, message: "Journal de classe enregistré" };
}

// ───────── Appel : absences des étudiants ─────────

export async function enregistrerAppel(seanceId: number, _prev: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireSession();
  const r = await seancePassee(seanceId);
  if ("erreur" in r) return { success: false, message: r.erreur! };

  // Seuls les étudiants inscrits (demande acceptée) dans la formation de la séance
  const inscrits = await prisma.demandeInscription.findMany({
    where: { formationId: r.seance!.formationId, etat: "ACCEPTEE" },
    select: { etudiantId: true },
  });
  const absents = inscrits
    .filter(({ etudiantId }) => formData.get(`absent_${etudiantId}`) === "on")
    .map(({ etudiantId }) => {
      const justifiee = formData.get(`justifiee_${etudiantId}`) === "on";
      const motif = String(formData.get(`motif_${etudiantId}`) ?? "").trim();
      return { seanceId, etudiantId, justifiee, motif: motif || null };
    });

  const sansMotif = absents.find((a) => a.justifiee && !a.motif);
  if (sansMotif) return { success: false, message: "Indiquez le motif de chaque absence justifiée" };

  await prisma.$transaction([
    prisma.absenceEtudiant.deleteMany({ where: { seanceId } }),
    prisma.absenceEtudiant.createMany({ data: absents }),
  ]);
  rafraichir(seanceId);
  return {
    success: true,
    message: absents.length === 0 ? "Appel enregistré : tous les étudiants sont présents" : `Appel enregistré : ${absents.length} absence(s)`,
  };
}

// ───────── Absence de l'enseignant (R9 : séance non payée) ─────────

export async function enregistrerAbsenceEnseignant(seanceId: number, _prev: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireSession();
  const r = await seancePassee(seanceId);
  if ("erreur" in r) return { success: false, message: r.erreur! };
  const seance = r.seance!;
  const absent = formData.get("absent") === "on";
  const justifiee = formData.get("justifiee") === "on";
  const motif = String(formData.get("motif") ?? "").trim();
  const fields = { motif };

  if (!absent) {
    await prisma.absenceEnseignant.deleteMany({ where: { seanceId } });
    rafraichir(seanceId);
    return { success: true, message: "L'enseignant est marqué présent" };
  }
  if (justifiee && !motif) return { success: false, message: "Indiquez le motif de l'absence justifiée", fields };

  const data = { enseignantId: seance.enseignantId, justifiee, motif: motif || null };
  await prisma.absenceEnseignant.upsert({ where: { seanceId }, update: data, create: { seanceId, ...data } });

  // La paie du mois déjà calculée devient obsolète
  const mois = seance.date.getUTCMonth() + 1;
  const annee = seance.date.getUTCFullYear();
  const paie = await prisma.paie.findUnique({ where: { enseignantId_mois_annee: { enseignantId: seance.enseignantId, mois, annee } } });
  rafraichir(seanceId);
  return {
    success: true,
    message: paie
      ? "Absence de l'enseignant enregistrée — pensez à recalculer la paie de ce mois"
      : "Absence de l'enseignant enregistrée (séance non comptée dans la paie)",
  };
}

// ───────── Absences : justification / suppression depuis la liste ─────────

export async function justifierAbsenceEtudiant(id: number, _prev: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireSession();
  const motif = String(formData.get("motif") ?? "").trim();
  if (motif.length < 3) return { success: false, message: "Le motif est obligatoire", errors: { motif: ["Saisissez un motif"] }, fields: { motif } };
  const a = await prisma.absenceEtudiant.update({ where: { id }, data: { justifiee: true, motif } });
  rafraichir(a.seanceId);
  return { success: true, message: "Absence justifiée" };
}

export async function supprimerAbsenceEtudiant(id: number): Promise<ActionResult> {
  await requireSession();
  const a = await prisma.absenceEtudiant.delete({ where: { id } });
  rafraichir(a.seanceId);
  return { success: true, message: "Absence supprimée" };
}

export async function supprimerAbsenceEnseignant(id: number): Promise<ActionResult> {
  await requireSession();
  const a = await prisma.absenceEnseignant.delete({ where: { id } });
  rafraichir(a.seanceId);
  return { success: true, message: "Absence de l'enseignant supprimée — pensez à recalculer la paie" };
}
