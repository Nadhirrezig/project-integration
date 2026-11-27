import Link from "next/link";
import { BookCheck, ChevronLeft, ChevronRight, UserX } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PrintButton } from "@/components/print-button";
import { requireSession } from "@/lib/auth";
import { aujourdhuiUTC, formatDate, versInputDate } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { CRENEAUX, dureeHeures } from "@/lib/referentiels";
import { cn } from "@/lib/utils";
import { AjouterSeanceDialog, FormationSelect } from "./edt-client";

const JOUR_MS = 86_400_000;
const NOM_JOUR = new Intl.DateTimeFormat("fr-FR", { weekday: "long", timeZone: "UTC" });
const SALLES: Record<string, string> = { TSIG: "Salle A1", ATBIG: "Salle B2", CAPI: "Labo C1" };

export default async function EmploiDuTempsPage({ searchParams }: { searchParams: Promise<{ formation?: string; semaine?: string }> }) {
  await requireSession();
  const params = await searchParams;
  const formations = await prisma.formation.findMany({ orderBy: [{ annee: "desc" }, { code: "asc" }] });
  if (formations.length === 0) {
    return <p className="py-16 text-center text-muted-foreground">Aucune formation : créez d&apos;abord une formation.</p>;
  }
  const formation = formations.find((f) => f.id === Number(params.formation)) ?? formations[0];
  const semaines = await prisma.semaine.findMany({ where: { formationId: formation.id }, orderBy: { numero: "asc" } });
  const aujourdhui = aujourdhuiUTC();
  const semaine =
    semaines.find((s) => s.numero === Number(params.semaine)) ??
    semaines.find((s) => s.dateDebut <= aujourdhui && aujourdhui <= s.dateFin) ??
    semaines[0];
  if (!semaine) return <p className="py-16 text-center text-muted-foreground">Cette formation n&apos;a pas de semaines.</p>;

  const [seances, matieres] = await Promise.all([
    prisma.seance.findMany({
      where: { semaineId: semaine.id },
      include: { matiere: true, enseignant: true, journal: { select: { id: true } }, absenceEnseignant: { select: { id: true } }, _count: { select: { absencesEtudiants: true } } },
    }),
    prisma.matiere.findMany({
      where: { modules: { some: { module: { formationId: formation.id } } } },
      orderBy: { nom: "asc" },
      include: { enseignant: true },
    }),
  ]);

  // Jours affichés : du 1er jour de la semaine, 6 jours (pas de dimanche)
  const jours = Array.from({ length: 7 }, (_, i) => new Date(semaine.dateDebut.getTime() + i * JOUR_MS))
    .filter((d) => d.getUTCDay() !== 0)
    .slice(0, 6);
  const cle = (d: Date, h: string) => `${versInputDate(d)}|${h}`;
  const parCase = new Map(seances.map((s) => [cle(s.date, s.heureDebut), s]));
  const lien = (numero: number) => `/emploi-du-temps?formation=${formation.id}&semaine=${numero}`;
  const totalHeures = seances.reduce((t, s) => t + dureeHeures(s.heureDebut, s.heureFin), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-3">
          <FormationSelect formations={formations.map((f) => ({ id: f.id, label: `${f.code} — ${f.annee}` }))} valeur={formation.id} />
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon" asChild disabled={semaine.numero === 1}>
              <Link href={lien(Math.max(1, semaine.numero - 1))} aria-label="Semaine précédente"><ChevronLeft /></Link>
            </Button>
            <span className="min-w-56 text-center text-sm font-medium">
              Semaine {semaine.numero} / {semaines.length} · {formatDate(semaine.dateDebut)} – {formatDate(semaine.dateFin)}
            </span>
            <Button variant="outline" size="icon" asChild>
              <Link href={lien(Math.min(semaines.length, semaine.numero + 1))} aria-label="Semaine suivante"><ChevronRight /></Link>
            </Button>
          </div>
          <Button variant="ghost" asChild><Link href={`/emploi-du-temps?formation=${formation.id}`}>Semaine en cours</Link></Button>
        </div>
        <PrintButton />
      </div>

      <div className="hidden print:block">
        <h2 className="text-lg font-semibold">Emploi du temps — {formation.code} {formation.annee}</h2>
        <p className="text-sm">Semaine {semaine.numero} : du {formatDate(semaine.dateDebut)} au {formatDate(semaine.dateFin)}</p>
      </div>

      <Card className="py-0">
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full table-fixed border-collapse text-sm">
            <thead>
              <tr className="border-b bg-muted/40">
                <th className="w-28 p-3 text-left font-medium">Horaire</th>
                {jours.map((j) => {
                  const estAujourdhui = j.getTime() === aujourdhui.getTime();
                  return (
                    <th key={j.getTime()} className={cn("p-3 text-left font-medium", estAujourdhui && "bg-primary/10 text-primary")}>
                      <span className="capitalize">{NOM_JOUR.format(j)}</span>
                      <span className="block text-xs font-normal text-muted-foreground">{formatDate(j)}</span>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {CRENEAUX.map((c) => (
                <tr key={c.debut} className="border-b last:border-0">
                  <td className="p-3 align-top font-medium whitespace-nowrap">
                    {c.debut}
                    <span className="block text-xs font-normal text-muted-foreground">{c.fin}</span>
                  </td>
                  {jours.map((j) => {
                    const s = parCase.get(cle(j, c.debut));
                    if (!s) {
                      const dejaCeJour = new Set(seances.filter((x) => x.date.getTime() === j.getTime()).map((x) => x.matiereId));
                      return (
                        <td key={j.getTime()} className="p-1.5 align-top">
                          <AjouterSeanceDialog
                            formationId={formation.id}
                            date={versInputDate(j)}
                            dateLabel={`${NOM_JOUR.format(j)} ${formatDate(j)}`}
                            heureDebut={c.debut}
                            heureFin={c.fin}
                            salleParDefaut={SALLES[formation.code] ?? "Salle 1"}
                            matieres={matieres.map((m) => ({
                              id: m.id,
                              nom: m.nom,
                              enseignant: m.enseignant ? `${m.enseignant.prenom} ${m.enseignant.nom}` : null,
                              dejaCeJour: dejaCeJour.has(m.id),
                            }))}
                          />
                        </td>
                      );
                    }
                    const absent = !!s.absenceEnseignant;
                    return (
                      <td key={j.getTime()} className="p-1.5 align-top">
                        <Link
                          href={`/emploi-du-temps/seance/${s.id}`}
                          className={cn(
                            "block min-h-20 rounded-md border-l-4 p-2 transition-colors",
                            absent ? "border-l-red-500 bg-red-50 hover:bg-red-100" : "border-l-primary bg-primary/5 hover:bg-primary/10",
                          )}
                        >
                          <span className="line-clamp-2 font-medium leading-snug">{s.matiere.nom}</span>
                          <span className="mt-1 block truncate text-xs text-muted-foreground">
                            {s.enseignant.prenom} {s.enseignant.nom}
                          </span>
                          <span className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                            {s.salle}
                            {s.journal && <BookCheck className="size-3.5 text-emerald-600" aria-label="Journal rempli" />}
                            {absent && <UserX className="size-3.5 text-red-600" aria-label="Enseignant absent" />}
                            {s._count.absencesEtudiants > 0 && <span className="text-amber-700">{s._count.absencesEtudiants} abs.</span>}
                          </span>
                        </Link>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground print:hidden">
        <span>{seances.length} séance(s) · {totalHeures.toLocaleString("fr-FR")} h cette semaine</span>
        <span className="flex items-center gap-1"><BookCheck className="size-3.5 text-emerald-600" /> journal rempli</span>
        <span className="flex items-center gap-1"><UserX className="size-3.5 text-red-600" /> enseignant absent</span>
        <Badge variant="outline">Cliquez sur une case vide pour planifier une séance</Badge>
      </div>
    </div>
  );
}
