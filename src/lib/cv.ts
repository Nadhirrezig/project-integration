import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

// Les CV sont stockés hors du dossier public (accès réservé à l'administrateur via /api/cv/[id]).
const DOSSIER = path.join(process.cwd(), "uploads", "cv");
const TAILLE_MAX = 2 * 1024 * 1024;

/** Valide et enregistre un CV PDF. Renvoie le nom de fichier, null si aucun fichier, ou une erreur. */
export async function enregistrerCv(fichier: FormDataEntryValue | null): Promise<{ nom: string | null } | { erreur: string }> {
  if (!(fichier instanceof File) || fichier.size === 0) return { nom: null };
  if (fichier.type !== "application/pdf" && !fichier.name.toLowerCase().endsWith(".pdf")) {
    return { erreur: "Le CV doit être un fichier PDF" };
  }
  if (fichier.size > TAILLE_MAX) return { erreur: "Le CV ne doit pas dépasser 2 Mo" };

  const octets = Buffer.from(await fichier.arrayBuffer());
  if (octets.subarray(0, 4).toString() !== "%PDF") return { erreur: "Le fichier n'est pas un PDF valide" };

  await mkdir(DOSSIER, { recursive: true });
  const nom = `${randomUUID()}.pdf`;
  await writeFile(path.join(DOSSIER, nom), octets);
  return { nom };
}

export async function lireCv(nom: string) {
  // nom généré par randomUUID : on refuse tout autre format (pas de « ../ »)
  if (!/^[0-9a-f-]{36}\.pdf$/.test(nom)) return null;
  try {
    return await readFile(path.join(DOSSIER, nom));
  } catch {
    return null;
  }
}

export async function supprimerCv(nom: string | null) {
  if (!nom || !/^[0-9a-f-]{36}\.pdf$/.test(nom)) return;
  await unlink(path.join(DOSSIER, nom)).catch(() => {});
}
