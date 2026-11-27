import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { supprimerSeance } from "@/lib/actions/seances";
import { requireSession } from "@/lib/auth";
import { aujourdhuiUTC, formatDate } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { AbsenceEnseignantForm, AppelForm, JournalForm } from "./seance-forms";

const NOM_JOUR = new Intl.DateTimeFormat("fr-FR", { weekday: "long", timeZone: "UTC" });

export default async function SeancePage({ params }: { params: Promise<{ id: string }> }) {
  await requireSession();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();

  const s = await prisma.seance.findUnique({
    where: { id },
    include: {
      formation: true, semaine: true, enseignant: true,
      matiere: { include: { lecons: { orderBy: { ordre: "asc" } } } },
      journal: true, absenceEnseignant: true, absencesEtudiants: true,
    },
  });
  if (!s) notFound();

  const inscrits = await prisma.demandeInscription.findMany({
    where: { formationId: s.formationId, etat: "ACCEPTEE" },
    include: { etudiant: true },
    orderBy: { etudiant: { nom: "asc" } },
  });
  const absences = new Map(s.absencesEtudiants.map((a) => [a.etudiantId, a]));
  const passee = s.date <= aujourdhuiUTC();
  const enseignant = `${s.enseignant.prenom} ${s.enseignant.nom}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href={`/emploi-du-temps?formation=${s.formationId}&semaine=${s.semaine.numero}`}
            className="mb-1 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" /> Retour à l&apos;emploi du temps
          </Link>
          <h2 className="flex items-center gap-3 text-xl font-semibold">
            {s.matiere.nom}
            <Badge>{s.formation.code}</Badge>
            {s.absenceEnseignant && <Badge variant="destructive">Enseignant absent</Badge>}
          </h2>
        </div>
        <ConfirmDialog
          description="Supprimer cette séance ? Impossible si un journal ou des absences ont été saisis."
          action={supprimerSeance.bind(null, s.id)}
          trigger={<Button variant="destructive"><Trash2 /> Supprimer la séance</Button>}
        />
      </div>

      <Card>
        <CardContent>
          <dl className="grid gap-4 text-sm sm:grid-cols-5">
            {[
              ["Date", <span key="d" className="capitalize">{NOM_JOUR.format(s.date)} {formatDate(s.date)}</span>],
              ["Horaire", `${s.heureDebut} – ${s.heureFin}`],
              ["Semaine", `Semaine ${s.semaine.numero}`],
              ["Enseignant", <Link key="e" href={`/enseignants/${s.enseignantId}`} className="hover:underline">{enseignant}</Link>],
              ["Salle", s.salle],
            ].map(([label, valeur]) => (
              <div key={String(label)}>
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="mt-1 font-medium">{valeur}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      {!passee ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Cette séance n&apos;a pas encore eu lieu : le journal de classe et l&apos;appel seront disponibles le jour de la séance.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 xl:grid-cols-5">
          <Card className="xl:col-span-3">
            <CardHeader>
              <CardTitle>Appel — absences des étudiants</CardTitle>
              <CardDescription>Étudiants inscrits en {s.formation.code} ({inscrits.length}). Cochez les absents.</CardDescription>
            </CardHeader>
            <CardContent>
              <AppelForm
                seanceId={s.id}
                etudiants={inscrits.map(({ etudiant: e }) => {
                  const a = absences.get(e.id);
                  return { id: e.id, matricule: e.matricule, nom: `${e.nom} ${e.prenom}`, absent: !!a, justifiee: a?.justifiee ?? false, motif: a?.motif ?? "" };
                })}
              />
            </CardContent>
          </Card>
          <div className="space-y-4 xl:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle>Journal de classe</CardTitle>
                <CardDescription>Contenu réellement traité pendant la séance.</CardDescription>
              </CardHeader>
              <CardContent>
                <JournalForm
                  seanceId={s.id}
                  lecons={s.matiere.lecons.map((l) => ({ id: l.id, titre: l.titre, ordre: l.ordre }))}
                  journal={s.journal}
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Présence de l&apos;enseignant</CardTitle>
              </CardHeader>
              <CardContent>
                <AbsenceEnseignantForm seanceId={s.id} enseignant={enseignant} absence={s.absenceEnseignant} />
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
