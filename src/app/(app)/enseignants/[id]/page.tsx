import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { EmptyRow } from "@/components/empty-row";
import { EtatBadge } from "@/components/etat-badge";
import { supprimerEnseignant } from "@/lib/actions/enseignants";
import { requireSession } from "@/lib/auth";
import { formatDate, formatMontant, formatTelephone } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { NouvelleDemandeEnseignementDialog } from "../../demandes-enseignement/demande-enseignement-actions";
import { AffecterMatiereForm } from "../affecter-matiere";
import { EnseignantDialog } from "../enseignant-dialog";

const MOIS = ["", "janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

export default async function EnseignantFichePage({ params }: { params: Promise<{ id: string }> }) {
  await requireSession();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();

  const [e, matieresLibres] = await Promise.all([
    prisma.enseignant.findUnique({
      where: { id },
      include: {
        demandesEnseignement: { orderBy: { dateDemande: "desc" } },
        matieres: {
          orderBy: { nom: "asc" },
          include: { modules: { include: { module: { select: { formation: { select: { id: true, code: true } } } } } }, _count: { select: { seances: true } } },
        },
        paies: { orderBy: [{ annee: "desc" }, { mois: "desc" }] },
        _count: { select: { absences: true, seances: true } },
      },
    }),
    prisma.matiere.findMany({ where: { enseignantId: null }, orderBy: { nom: "asc" }, select: { id: true, nom: true } }),
  ]);
  if (!e) notFound();

  const valide = e.demandesEnseignement.some((d) => d.etat === "ACCEPTEE");
  const demandeActive = e.demandesEnseignement.some((d) => d.etat !== "REFUSEE");
  const infos: [string, React.ReactNode][] = [
    ["CIN", e.cin],
    ["Téléphone", formatTelephone(e.telephone)],
    ["E-mail", e.email],
    ["Adresse", e.adresse],
    ["Spécialité", e.specialite],
    ["Séances / absences", `${e._count.seances} séance(s) · ${e._count.absences} absence(s)`],
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href="/enseignants" className="mb-1 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" /> Retour aux enseignants
          </Link>
          <h2 className="flex items-center gap-3 text-xl font-semibold">
            {e.prenom} {e.nom}
            {valide ? <Badge className="bg-emerald-100 text-emerald-800">Enseignant validé</Badge> : <Badge variant="outline">Non validé</Badge>}
          </h2>
        </div>
        <div className="flex gap-2">
          <EnseignantDialog enseignant={{ id: e.id, nom: e.nom, prenom: e.prenom, cin: e.cin, adresse: e.adresse, telephone: e.telephone, email: e.email, specialite: e.specialite }} />
          <ConfirmDialog
            description={`Supprimer l'enseignant ${e.prenom} ${e.nom} ?`}
            action={supprimerEnseignant.bind(null, e.id)}
            trigger={<Button variant="destructive"><Trash2 /> Supprimer</Button>}
          />
        </div>
      </div>

      <Card>
        <CardContent>
          <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-3">
            {infos.map(([label, valeur]) => (
              <div key={label}>
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="mt-1 font-medium">{valeur}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Demandes d&apos;enseignement ({e.demandesEnseignement.length})</CardTitle>
          {!demandeActive && <NouvelleDemandeEnseignementDialog enseignant={{ id: e.id, label: `${e.nom} ${e.prenom}` }} />}
        </CardHeader>
        <CardContent className="px-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Date</TableHead>
                <TableHead>Résumé du CV</TableHead>
                <TableHead className="text-center">Heures proposées</TableHead>
                <TableHead>État</TableHead>
                <TableHead className="pr-4">Motif de refus</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {e.demandesEnseignement.length === 0 ? (
                <EmptyRow colSpan={5} message="Aucune demande d'enseignement." />
              ) : (
                e.demandesEnseignement.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell className="pl-4">{formatDate(d.dateDemande)}</TableCell>
                    <TableCell className="max-w-md text-sm whitespace-normal">
                      {d.cv}
                      {d.cvFichier && (
                        <a href={`/api/cv/${d.id}`} target="_blank" className="ml-2 inline-flex items-center gap-1 text-primary hover:underline">
                          <FileText className="size-3.5" /> CV (PDF)
                        </a>
                      )}
                    </TableCell>
                    <TableCell className="text-center">{d.nbHeuresPropose} h</TableCell>
                    <TableCell><EtatBadge etat={d.etat} /></TableCell>
                    <TableCell className="pr-4 text-sm">{d.motifRefus ?? "—"}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Matières enseignées ({e.matieres.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {e.matieres.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucune matière affectée.</p>
            ) : (
              <ul className="divide-y rounded-md border">
                {e.matieres.map((m) => (
                  <li key={m.id} className="flex items-center justify-between px-3 py-2 text-sm">
                    <Link href={`/matieres/${m.id}`} className="font-medium hover:underline">{m.nom}</Link>
                    <span className="flex items-center gap-1">
                      {[...new Set(m.modules.map((x) => x.module.formation.code))].map((c) => (
                        <Badge key={c} variant="secondary">{c}</Badge>
                      ))}
                      <span className="ml-2 text-muted-foreground">{m.nbHeuresTotal} h</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {valide ? (
              <AffecterMatiereForm enseignantId={e.id} matieres={matieresLibres} />
            ) : (
              <p className="text-sm text-muted-foreground">L&apos;affectation de matières sera possible après l&apos;acceptation de sa demande.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Paies calculées</CardTitle>
          </CardHeader>
          <CardContent className="px-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-4">Mois</TableHead>
                  <TableHead className="text-center">Heures</TableHead>
                  <TableHead className="pr-4 text-right">Montant</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {e.paies.length === 0 ? (
                  <EmptyRow colSpan={3} message="Aucune paie calculée." />
                ) : (
                  e.paies.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="pl-4 capitalize">
                        <Link href={`/paie/${p.id}`} className="hover:underline">{MOIS[p.mois]} {p.annee}</Link>
                      </TableCell>
                      <TableCell className="text-center">{p.nbHeures} h</TableCell>
                      <TableCell className="pr-4 text-right font-medium">{formatMontant(p.montant)}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
