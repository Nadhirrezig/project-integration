import { getSession } from "@/lib/session";
import { lireCv } from "@/lib/cv";
import { prisma } from "@/lib/prisma";

// Téléchargement du CV d'une demande d'enseignement (administrateur connecté uniquement)
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getSession())) return new Response("Non autorisé", { status: 401 });
  const demande = await prisma.demandeEnseignement.findUnique({
    where: { id: Number((await params).id) || 0 },
    include: { enseignant: true },
  });
  const contenu = demande?.cvFichier ? await lireCv(demande.cvFichier) : null;
  if (!demande || !contenu) return new Response("CV introuvable", { status: 404 });

  const nom = `CV-${demande.enseignant.nom}-${demande.enseignant.prenom}.pdf`.replace(/\s+/g, "-");
  return new Response(new Uint8Array(contenu), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${nom}"` },
  });
}
