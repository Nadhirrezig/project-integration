import { Suspense } from "react";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { CalendarDays } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { EmptyRow } from "@/components/empty-row";
import { ListHeader } from "@/components/list-header";
import { supprimerAbsenceEnseignant, supprimerAbsenceEtudiant } from "@/lib/actions/seances";
import { requireSession } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { dureeHeures } from "@/lib/referentiels";
import { FiltreFormation, JustifierDialog } from "./absence-actions";

const Justif = ({ ok }: { ok: boolean }) =>
  ok ? <Badge className="border-transparent bg-emerald-100 text-emerald-800">Justifiée</Badge> : <Badge className="border-transparent bg-red-100 text-red-800">Non justifiée</Badge>;

export default async function AbsencesPage({ searchParams }: { searchParams: Promise<{ q?: string; formation?: string }> }) {
  await requireSession();
  const params = await searchParams;
  const q = params.q?.trim() ?? "";
  const formationId = Number(params.formation) || undefined;

  const filtreSeance: Prisma.SeanceWhereInput = formationId ? { formationId } : {};
  const whereEtu: Prisma.AbsenceEtudiantWhereInput = {
    seance: filtreSeance,
    ...(q && {
      OR: [
        { etudiant: { nom: { contains: q, mode: "insensitive" } } },
        { etudiant: { prenom: { contains: q, mode: "insensitive" } } },
        { etudiant: { matricule: { contains: q, mode: "insensitive" } } },
        { seance: { matiere: { nom: { contains: q, mode: "insensitive" } } } },
      ],
    }),
  };
  const whereEns: Prisma.AbsenceEnseignantWhereInput = {
    seance: filtreSeance,
    ...(q && {
      OR: [
        { enseignant: { nom: { contains: q, mode: "insensitive" } } },
        { enseignant: { prenom: { contains: q, mode: "insensitive" } } },
        { seance: { matiere: { nom: { contains: q, mode: "insensitive" } } } },
      ],
    }),
  };
  const inclureSeance = { seance: { include: { formation: true, matiere: true } } } as const;

  const [absEtu, absEns, formations] = await Promise.all([
    prisma.absenceEtudiant.findMany({ where: whereEtu, include: { etudiant: true, ...inclureSeance }, orderBy: [{ seance: { date: "desc" } }, { seance: { heureDebut: "desc" } }] }),
    prisma.absenceEnseignant.findMany({ where: whereEns, include: { enseignant: true, ...inclureSeance }, orderBy: { seance: { date: "desc" } } }),
    prisma.formation.findMany({ orderBy: { code: "asc" } }),
  ]);

  // Totaux par étudiant
  const totaux = [...absEtu.reduce((m, a) => {
    const t = m.get(a.etudiantId) ?? { etudiant: a.etudiant, formation: a.seance.formation.code, total: 0, justifiees: 0, heures: 0 };
    t.total++;
    t.heures += dureeHeures(a.seance.heureDebut, a.seance.heureFin);
    if (a.justifiee) t.justifiees++;
    return m.set(a.etudiantId, t);
  }, new Map<number, { etudiant: (typeof absEtu)[number]["etudiant"]; formation: string; total: number; justifiees: number; heures: number }>()).values()]
    .sort((a, b) => b.total - a.total || a.etudiant.nom.localeCompare(b.etudiant.nom));

  const vide = q || formationId ? "Aucune absence ne correspond aux filtres." : "Aucune absence enregistrée.";
  const celluleSeance = (s: (typeof absEtu)[number]["seance"]) => (
    <>
      <TableCell className="pl-4 whitespace-nowrap">
        <Link href={`/emploi-du-temps/seance/${s.id}`} className="hover:underline">{formatDate(s.date)}</Link>
        <div className="text-xs text-muted-foreground">{s.heureDebut} – {s.heureFin}</div>
      </TableCell>
      <TableCell><Badge>{s.formation.code}</Badge></TableCell>
      <TableCell>{s.matiere.nom}</TableCell>
    </>
  );

  return (
    <div>
      <ListHeader
        title="Suivi des absences"
        count={absEtu.length + absEns.length}
        searchPlaceholder="Nom, matricule ou matière…"
        action={
          <>
            <Suspense><FiltreFormation formations={formations.map((f) => ({ id: f.id, label: `${f.code} — ${f.annee}` }))} /></Suspense>
            <Button asChild><Link href="/emploi-du-temps"><CalendarDays /> Saisir l&apos;appel</Link></Button>
          </>
        }
      />
      <Tabs defaultValue="etudiants">
        <TabsList>
          <TabsTrigger value="etudiants">Étudiants ({absEtu.length})</TabsTrigger>
          <TabsTrigger value="enseignants">Enseignants ({absEns.length})</TabsTrigger>
          <TabsTrigger value="totaux">Totaux par étudiant ({totaux.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="etudiants">
          <Card className="py-0">
            <CardContent className="px-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-4">Séance</TableHead>
                    <TableHead>Formation</TableHead>
                    <TableHead>Matière</TableHead>
                    <TableHead>Étudiant</TableHead>
                    <TableHead>Justification</TableHead>
                    <TableHead>Motif</TableHead>
                    <TableHead className="pr-4 text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {absEtu.length === 0 ? <EmptyRow colSpan={7} message={vide} /> : absEtu.map((a) => (
                    <TableRow key={a.id}>
                      {celluleSeance(a.seance)}
                      <TableCell>
                        <Link href={`/etudiants/${a.etudiantId}`} className="font-medium hover:underline">{a.etudiant.nom} {a.etudiant.prenom}</Link>
                      </TableCell>
                      <TableCell><Justif ok={a.justifiee} /></TableCell>
                      <TableCell className="text-sm">{a.motif ?? "—"}</TableCell>
                      <TableCell className="pr-4">
                        <div className="flex justify-end gap-1">
                          {!a.justifiee && <JustifierDialog absenceId={a.id} etudiant={`${a.etudiant.prenom} ${a.etudiant.nom} — ${a.seance.matiere.nom}, ${formatDate(a.seance.date)}`} />}
                          <ConfirmDialog description="Supprimer cette absence (saisie par erreur) ?" action={supprimerAbsenceEtudiant.bind(null, a.id)} />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="enseignants">
          <Card className="py-0">
            <CardContent className="px-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-4">Séance</TableHead>
                    <TableHead>Formation</TableHead>
                    <TableHead>Matière</TableHead>
                    <TableHead>Enseignant</TableHead>
                    <TableHead>Justification</TableHead>
                    <TableHead>Motif</TableHead>
                    <TableHead className="pr-4 text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {absEns.length === 0 ? <EmptyRow colSpan={7} message={vide} /> : absEns.map((a) => (
                    <TableRow key={a.id}>
                      {celluleSeance(a.seance)}
                      <TableCell>
                        <Link href={`/enseignants/${a.enseignantId}`} className="font-medium hover:underline">{a.enseignant.prenom} {a.enseignant.nom}</Link>
                      </TableCell>
                      <TableCell><Justif ok={a.justifiee} /></TableCell>
                      <TableCell className="text-sm">{a.motif ?? "—"}</TableCell>
                      <TableCell className="pr-4">
                        <div className="flex justify-end">
                          <ConfirmDialog description="Supprimer cette absence ? La séance sera de nouveau comptée dans la paie." action={supprimerAbsenceEnseignant.bind(null, a.id)} />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="totaux">
          <Card className="py-0">
            <CardContent className="px-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-4">Étudiant</TableHead>
                    <TableHead>Formation</TableHead>
                    <TableHead className="text-center">Absences</TableHead>
                    <TableHead className="text-center">Justifiées</TableHead>
                    <TableHead className="text-center">Non justifiées</TableHead>
                    <TableHead className="pr-4 text-center">Heures manquées</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {totaux.length === 0 ? <EmptyRow colSpan={6} message={vide} /> : totaux.map((t) => (
                    <TableRow key={t.etudiant.id}>
                      <TableCell className="pl-4">
                        <Link href={`/etudiants/${t.etudiant.id}`} className="font-medium hover:underline">{t.etudiant.nom} {t.etudiant.prenom}</Link>
                        <span className="ml-2 font-mono text-xs text-muted-foreground">{t.etudiant.matricule}</span>
                      </TableCell>
                      <TableCell><Badge>{t.formation}</Badge></TableCell>
                      <TableCell className="text-center font-medium">{t.total}</TableCell>
                      <TableCell className="text-center">{t.justifiees}</TableCell>
                      <TableCell className="text-center">{t.total - t.justifiees}</TableCell>
                      <TableCell className="pr-4 text-center">{t.heures.toLocaleString("fr-FR")} h</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
