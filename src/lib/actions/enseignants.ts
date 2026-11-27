"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSession } from "@/lib/auth";
import { enregistrerCv, supprimerCv } from "@/lib/cv";
import { prisma } from "@/lib/prisma";
import type { ActionResult } from "@/lib/action-result";

const LIBELLE_ETAT = { EN_ATTENTE: "en attente", ACCEPTEE: "acceptée", REFUSEE: "refusée" } as const;

function rafraichir(enseignantId?: number) {
  revalidatePath("/enseignants");
  revalidatePath("/demandes-enseignement");
  revalidatePath("/matieres");
  revalidatePath("/");
  if (enseignantId) revalidatePath(`/enseignants/${enseignantId}`);
}

// ───────── Enseignant ─────────

const CHAMPS = ["nom", "prenom", "cin", "adresse", "telephone", "email", "specialite"] as const;

const enseignantSchema = z.object({
  nom: z.string().trim().min(2, "Le nom doit contenir au moins 2 caractères"),
  prenom: z.string().trim().min(2, "Le prénom doit contenir au moins 2 caractères"),
  cin: z.string().trim().regex(/^\d{8}$/, "Le CIN doit contenir exactement 8 chiffres"),
  adresse: z.string().trim().min(5, "L'adresse doit contenir au moins 5 caractères"),
  telephone: z
    .string()
    .transform((v) => v.replace(/[\s.-]/g, "").replace(/^(\+216|00216)/, ""))
    .pipe(z.string().regex(/^\d{8}$/, "Le téléphone doit contenir 8 chiffres")),
  email: z.string().trim().toLowerCase().pipe(z.email("Adresse e-mail invalide")),
  specialite: z.string().trim().min(2, "La spécialité est obligatoire"),
});

function lire(formData: FormData) {
  const fields = Object.fromEntries(CHAMPS.map((k) => [k, String(formData.get(k) ?? "")])) as Record<string, string>;
  return { fields, parsed: enseignantSchema.safeParse(fields) };
}

const erreurs = (error: z.ZodError, fields: Record<string, string>): ActionResult => ({
  success: false,
  message: "Veuillez corriger les erreurs du formulaire",
  errors: z.flattenError(error).fieldErrors,
  fields,
});

async function cinPris(cin: string, saufId?: number) {
  return prisma.enseignant.findFirst({ where: { cin, ...(saufId ? { NOT: { id: saufId } } : {}) } });
}

export async function creerEnseignant(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireSession();
  const { fields, parsed } = lire(formData);
  if (!parsed.success) return erreurs(parsed.error, fields);
  if (await cinPris(parsed.data.cin)) {
    return { success: false, message: "Un enseignant avec ce CIN existe déjà", errors: { cin: ["CIN déjà utilisé"] }, fields };
  }
  const e = await prisma.enseignant.create({ data: parsed.data });
  rafraichir(e.id);
  return { success: true, message: `Enseignant ${e.prenom} ${e.nom} ajouté`, redirectTo: `/enseignants/${e.id}` };
}

export async function modifierEnseignant(id: number, _prev: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireSession();
  const { fields, parsed } = lire(formData);
  if (!parsed.success) return erreurs(parsed.error, fields);
  if (await cinPris(parsed.data.cin, id)) {
    return { success: false, message: "Un enseignant avec ce CIN existe déjà", errors: { cin: ["CIN déjà utilisé"] }, fields };
  }
  await prisma.enseignant.update({ where: { id }, data: parsed.data });
  rafraichir(id);
  return { success: true, message: "Enseignant modifié" };
}

export async function supprimerEnseignant(id: number): Promise<ActionResult> {
  await requireSession();
  const [matieres, seances, paies] = await Promise.all([
    prisma.matiere.count({ where: { enseignantId: id } }),
    prisma.seance.count({ where: { enseignantId: id } }),
    prisma.paie.count({ where: { enseignantId: id } }),
  ]);
  if (matieres > 0) return { success: false, message: `Impossible de supprimer : ${matieres} matière(s) sont affectées à cet enseignant` };
  if (seances > 0) return { success: false, message: `Impossible de supprimer : ${seances} séance(s) sont liées à cet enseignant` };
  if (paies > 0) return { success: false, message: "Impossible de supprimer : des paies ont déjà été calculées pour cet enseignant" };

  const demandes = await prisma.demandeEnseignement.findMany({ where: { enseignantId: id }, select: { cvFichier: true } });
  const e = await prisma.enseignant.delete({ where: { id } });
  await Promise.all(demandes.map((d) => supprimerCv(d.cvFichier)));
  rafraichir();
  return { success: true, message: `Enseignant ${e.prenom} ${e.nom} supprimé`, redirectTo: "/enseignants" };
}

/** Diagramme de séquence 3.6 : après acceptation, l'administrateur affecte une matière (R6a). */
export async function affecterMatiere(enseignantId: number, _prev: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireSession();
  const matiereId = Number(formData.get("matiereId"));
  if (!matiereId) return { success: false, message: "Veuillez choisir une matière" };

  const [enseignant, matiere] = await Promise.all([
    prisma.enseignant.findUnique({
      where: { id: enseignantId },
      include: { demandesEnseignement: { where: { etat: "ACCEPTEE" }, select: { id: true } } },
    }),
    prisma.matiere.findUnique({ where: { id: matiereId }, include: { enseignant: true } }),
  ]);
  if (!enseignant || !matiere) return { success: false, message: "Enseignant ou matière introuvable" };
  if (enseignant.demandesEnseignement.length === 0) {
    return { success: false, message: "La demande d'enseignement de cet enseignant n'est pas encore acceptée" };
  }
  // R6a : une matière n'a qu'un seul formateur
  if (matiere.enseignant) {
    return {
      success: false,
      message: `« ${matiere.nom} » est déjà enseignée par ${matiere.enseignant.prenom} ${matiere.enseignant.nom}`,
    };
  }
  await prisma.matiere.update({ where: { id: matiereId }, data: { enseignantId } });
  rafraichir(enseignantId);
  return { success: true, message: `« ${matiere.nom} » affectée à ${enseignant.prenom} ${enseignant.nom}` };
}

// ───────── Demandes d'enseignement (R8) ─────────

export async function creerDemandeEnseignement(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireSession();
  const fields = {
    enseignantId: String(formData.get("enseignantId") ?? ""),
    cv: String(formData.get("cv") ?? ""),
    nbHeuresPropose: String(formData.get("nbHeuresPropose") ?? ""),
  };
  const parsed = z
    .object({
      enseignantId: z.coerce.number().int().positive("Veuillez choisir un enseignant"),
      cv: z.string().trim().min(20, "Le résumé du CV doit contenir au moins 20 caractères"),
      nbHeuresPropose: z.coerce
        .number({ error: "Le nombre d'heures doit être un nombre" })
        .int("Le nombre d'heures doit être un entier")
        .min(1, "Le nombre d'heures doit être supérieur à 0")
        .max(2000, "Le nombre d'heures est trop élevé"),
    })
    .safeParse({ ...fields, enseignantId: fields.enseignantId || "0" });
  if (!parsed.success) return erreurs(parsed.error, fields);

  const enseignant = await prisma.enseignant.findUnique({ where: { id: parsed.data.enseignantId } });
  if (!enseignant) return { success: false, message: "Enseignant introuvable", fields };

  // Une seule demande active (en attente ou acceptée) par enseignant
  const active = await prisma.demandeEnseignement.findFirst({
    where: { enseignantId: enseignant.id, etat: { in: ["EN_ATTENTE", "ACCEPTEE"] } },
  });
  if (active) {
    return {
      success: false,
      message: `${enseignant.prenom} ${enseignant.nom} a déjà une demande ${LIBELLE_ETAT[active.etat]}`,
      fields,
    };
  }

  const cv = await enregistrerCv(formData.get("cvFichier"));
  if ("erreur" in cv) return { success: false, message: cv.erreur, errors: { cvFichier: [cv.erreur] }, fields };

  await prisma.demandeEnseignement.create({
    data: { enseignantId: enseignant.id, cv: parsed.data.cv, cvFichier: cv.nom, nbHeuresPropose: parsed.data.nbHeuresPropose },
  });
  rafraichir(enseignant.id);
  return { success: true, message: `Demande d'enseignement enregistrée pour ${enseignant.prenom} ${enseignant.nom} — en attente` };
}

export async function accepterDemandeEnseignement(id: number): Promise<ActionResult> {
  await requireSession();
  const d = await prisma.demandeEnseignement.findUnique({ where: { id }, include: { enseignant: true } });
  if (!d) return { success: false, message: "Demande introuvable" };
  if (d.etat !== "EN_ATTENTE") return { success: false, message: `Cette demande est déjà ${LIBELLE_ETAT[d.etat]}` };
  await prisma.demandeEnseignement.update({ where: { id }, data: { etat: "ACCEPTEE", motifRefus: null } });
  rafraichir(d.enseignantId);
  return { success: true, message: `Demande de ${d.enseignant.prenom} ${d.enseignant.nom} acceptée — vous pouvez lui affecter des matières` };
}

export async function refuserDemandeEnseignement(id: number, _prev: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireSession();
  const fields = { motif: String(formData.get("motif") ?? "").trim() };
  if (fields.motif.length < 5) {
    return { success: false, message: "Le motif de refus est obligatoire", errors: { motif: ["Saisissez un motif (au moins 5 caractères)"] }, fields };
  }
  const d = await prisma.demandeEnseignement.findUnique({ where: { id }, include: { enseignant: true } });
  if (!d) return { success: false, message: "Demande introuvable" };
  if (d.etat !== "EN_ATTENTE") return { success: false, message: `Cette demande est déjà ${LIBELLE_ETAT[d.etat]}` };
  await prisma.demandeEnseignement.update({ where: { id }, data: { etat: "REFUSEE", motifRefus: fields.motif } });
  rafraichir(d.enseignantId);
  return { success: true, message: `Demande de ${d.enseignant.prenom} ${d.enseignant.nom} refusée` };
}
