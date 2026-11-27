import Link from "next/link";
import { FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { EmptyRow } from "@/components/empty-row";
import { PrintButton } from "@/components/print-button";
import { supprimerPaie } from "@/lib/actions/paie";
import { requireSession } from "@/lib/auth";
import { aujourdhuiUTC, formatDate, formatMontant } from "@/lib/format";
import { heuresAssurees } from "@/lib/paie";
import { prisma } from "@/lib/prisma";
import { MOIS } from "@/lib/referentiels";
import { CalculerPaieForm, PeriodeSelect } from "./paie-client";

export default async function PaiePage({ searchParams }: { searchParams: Promise<{ mois?: string; annee?: string }> }) {
  await requireSession();
  const params = await searchParams;
  const auj = aujourdhuiUTC();
  // Par défaut : le mois précédent (dernier mois complet)
  const defaut = new Date(Date.UTC(auj.getUTCFullYear(), auj.getUTCMonth() - 1, 1));
  const mois = Math.min(12, Math.max(1, Number(params.mois) || defaut.getUTCMonth() + 1));
  const annee = Number(params.annee) || defaut.getUTCFullYear();

  const [paies, parametre] = await Promise.all([
    prisma.paie.findMany({ where: { mois, annee }, include: { enseignant: true }, orderBy: { enseignant: { nom: "asc" } } }),
    prisma.parametre.findUnique({ where: { id: 1 } }),
  ]);
  const lignes = await Promise.all(paies.map(async (p) => ({ ...p, ...(await heuresAssurees(p.enseignantId, mois, annee)) })));
  const total = paies.reduce((t, p) => t + p.montant, 0);
  const totalHeures = paies.reduce((t, p) => t + p.nbHeures, 0);
  const periode = `${MOIS[mois - 1]} ${annee}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Paie des enseignants — <span className="capitalize">{periode}</span></h2>
          <p className="text-sm text-muted-foreground">
            Heures assurées dans le mois × taux horaire ({formatMontant(parametre?.tauxHoraire ?? 0)} / h). Les séances où l&apos;enseignant était absent ne sont pas comptées.
          </p>
        </div>
        <div className="flex items-center gap-2 print:hidden">
          <PeriodeSelect mois={mois} annee={annee} annees={[annee - 1, annee, annee + 1]} />
          <CalculerPaieForm mois={mois} annee={annee} dejaCalculee={paies.length > 0} />
          {paies.length > 0 && <PrintButton />}
        </div>
      </div>

      <Card className="py-0">
        <CardContent className="px-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Enseignant</TableHead>
                <TableHead className="text-center">Séances assurées</TableHead>
                <TableHead className="text-center">Absences</TableHead>
                <TableHead className="text-center">Heures</TableHead>
                <TableHead className="text-right">Taux horaire</TableHead>
                <TableHead className="text-right">Montant</TableHead>
                <TableHead>Calculée le</TableHead>
                <TableHead className="pr-4 text-right print:hidden">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {lignes.length === 0 ? (
                <EmptyRow colSpan={8} message={`La paie de ${periode} n'a pas encore été calculée. Cliquez sur « Calculer la paie ».`} />
              ) : (
                lignes.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="pl-4 font-medium">
                      <Link href={`/enseignants/${p.enseignantId}`} className="hover:underline">{p.enseignant.prenom} {p.enseignant.nom}</Link>
                    </TableCell>
                    <TableCell className="text-center">{p.nbSeances}</TableCell>
                    <TableCell className="text-center">{p.nbAbsences > 0 ? <span className="font-medium text-red-700">{p.nbAbsences}</span> : 0}</TableCell>
                    <TableCell className="text-center">{p.nbHeures.toLocaleString("fr-FR")} h</TableCell>
                    <TableCell className="text-right">{formatMontant(p.tauxHoraire)}</TableCell>
                    <TableCell className="text-right font-semibold">{formatMontant(p.montant)}</TableCell>
                    <TableCell>{formatDate(p.dateCalcul)}</TableCell>
                    <TableCell className="pr-4 print:hidden">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="sm" asChild>
                          <Link href={`/paie/${p.id}`}><FileText /> Fiche de paie</Link>
                        </Button>
                        <ConfirmDialog description="Supprimer cette ligne de paie ?" action={supprimerPaie.bind(null, p.id)} />
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
            {lignes.length > 0 && (
              <TableFooter>
                <TableRow>
                  <TableCell className="pl-4 font-semibold">Total</TableCell>
                  <TableCell colSpan={2} />
                  <TableCell className="text-center font-semibold">{totalHeures.toLocaleString("fr-FR")} h</TableCell>
                  <TableCell />
                  <TableCell className="text-right font-semibold">{formatMontant(total)}</TableCell>
                  <TableCell colSpan={2} className="print:hidden" />
                </TableRow>
              </TableFooter>
            )}
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
