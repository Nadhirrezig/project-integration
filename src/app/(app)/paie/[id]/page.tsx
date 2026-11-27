import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, GraduationCap } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PrintButton } from "@/components/print-button";
import { requireSession } from "@/lib/auth";
import { formatDate, formatMontant, formatTelephone } from "@/lib/format";
import { seancesDuMois } from "@/lib/paie";
import { prisma } from "@/lib/prisma";
import { MOIS } from "@/lib/referentiels";

export default async function FichePaiePage({ params }: { params: Promise<{ id: string }> }) {
  await requireSession();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();

  const [p, parametre] = await Promise.all([
    prisma.paie.findUnique({ where: { id }, include: { enseignant: true } }),
    prisma.parametre.findUnique({ where: { id: 1 } }),
  ]);
  if (!p) notFound();
  const seances = await seancesDuMois(p.enseignantId, p.mois, p.annee);
  const periode = `${MOIS[p.mois - 1]} ${p.annee}`;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between print:hidden">
        <Link href={`/paie?mois=${p.mois}&annee=${p.annee}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Retour à la paie
        </Link>
        <PrintButton label="Imprimer la fiche" />
      </div>

      <Card className="mx-auto max-w-3xl print:shadow-none print:ring-0">
        <CardContent className="space-y-6 py-4">
          <div className="flex items-start justify-between border-b pb-4">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-md bg-primary text-primary-foreground">
                <GraduationCap className="size-5" />
              </div>
              <div>
                <p className="font-semibold">{parametre?.nomCentre}</p>
                <p className="text-xs text-muted-foreground">Gestion de Scolarité</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-lg font-semibold text-primary">FICHE DE PAIE</p>
              <p className="text-sm capitalize">{periode}</p>
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-x-8 gap-y-2 text-sm">
            <div><dt className="text-muted-foreground">Enseignant</dt><dd className="font-medium">{p.enseignant.prenom} {p.enseignant.nom}</dd></div>
            <div><dt className="text-muted-foreground">CIN</dt><dd className="font-medium">{p.enseignant.cin}</dd></div>
            <div><dt className="text-muted-foreground">Spécialité</dt><dd className="font-medium">{p.enseignant.specialite}</dd></div>
            <div><dt className="text-muted-foreground">Téléphone</dt><dd className="font-medium">{formatTelephone(p.enseignant.telephone)}</dd></div>
          </dl>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Horaire</TableHead>
                <TableHead>Formation</TableHead>
                <TableHead>Matière</TableHead>
                <TableHead className="text-center">Durée</TableHead>
                <TableHead className="text-right">Statut</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {seances.map((s) => (
                <TableRow key={s.id} className={s.assuree ? undefined : "bg-red-50 text-red-800"}>
                  <TableCell>{formatDate(s.date)}</TableCell>
                  <TableCell className="whitespace-nowrap">{s.horaire}</TableCell>
                  <TableCell>{s.formation}</TableCell>
                  <TableCell>{s.matiere}</TableCell>
                  <TableCell className="text-center">{s.duree.toLocaleString("fr-FR")} h</TableCell>
                  <TableCell className="text-right">{s.assuree ? "Assurée" : "Absent — non payée"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <div className="ml-auto w-72 space-y-1 rounded-md border p-4 text-sm">
            <div className="flex justify-between"><span>Heures assurées</span><span className="font-medium">{p.nbHeures.toLocaleString("fr-FR")} h</span></div>
            <div className="flex justify-between"><span>Taux horaire</span><span className="font-medium">{formatMontant(p.tauxHoraire)}</span></div>
            <div className="mt-2 flex justify-between border-t pt-2 text-base font-semibold text-primary">
              <span>Net à payer</span><span>{formatMontant(p.montant)}</span>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">Calculée le {formatDate(p.dateCalcul)} — {p.nbHeures.toLocaleString("fr-FR")} h × {formatMontant(p.tauxHoraire)}.</p>
        </CardContent>
      </Card>
    </div>
  );
}
