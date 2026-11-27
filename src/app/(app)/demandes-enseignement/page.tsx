import Link from "next/link";
import type { EtatDemande, Prisma } from "@prisma/client";
import { FileText } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyRow } from "@/components/empty-row";
import { ListHeader } from "@/components/list-header";
import { requireSession } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import {
  AccepterEnseignementButton, NouvelleDemandeEnseignementDialog, RefuserEnseignementDialog,
} from "./demande-enseignement-actions";

const ONGLETS: { etat: EtatDemande; valeur: string; label: string; vide: string }[] = [
  { etat: "EN_ATTENTE", valeur: "attente", label: "En attente", vide: "en attente" },
  { etat: "ACCEPTEE", valeur: "acceptees", label: "Acceptées", vide: "acceptée" },
  { etat: "REFUSEE", valeur: "refusees", label: "Refusées", vide: "refusée" },
];

export default async function DemandesEnseignementPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireSession();
  const q = (await searchParams).q?.trim() ?? "";
  const where: Prisma.DemandeEnseignementWhereInput = q
    ? {
        OR: [
          { enseignant: { nom: { contains: q, mode: "insensitive" } } },
          { enseignant: { prenom: { contains: q, mode: "insensitive" } } },
          { enseignant: { specialite: { contains: q, mode: "insensitive" } } },
          { cv: { contains: q, mode: "insensitive" } },
        ],
      }
    : {};

  const [demandes, sansDemandeActive] = await Promise.all([
    prisma.demandeEnseignement.findMany({ where, orderBy: [{ dateDemande: "desc" }, { id: "desc" }], include: { enseignant: true } }),
    prisma.enseignant.findMany({
      where: { demandesEnseignement: { none: { etat: { in: ["EN_ATTENTE", "ACCEPTEE"] } } } },
      orderBy: [{ nom: "asc" }, { prenom: "asc" }],
    }),
  ]);
  const parEtat = (etat: EtatDemande) => demandes.filter((d) => d.etat === etat);

  return (
    <div>
      <ListHeader
        title="Demandes d'enseignement"
        count={demandes.length}
        searchPlaceholder="Enseignant, spécialité ou CV…"
        action={<NouvelleDemandeEnseignementDialog enseignants={sansDemandeActive.map((e) => ({ id: e.id, label: `${e.nom} ${e.prenom} — ${e.specialite}` }))} />}
      />
      <Tabs defaultValue="attente">
        <TabsList>
          {ONGLETS.map((o) => (
            <TabsTrigger key={o.valeur} value={o.valeur}>{o.label} ({parEtat(o.etat).length})</TabsTrigger>
          ))}
        </TabsList>
        {ONGLETS.map((o) => (
          <TabsContent key={o.valeur} value={o.valeur}>
            <Card className="py-0">
              <CardContent className="px-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="pl-4">Enseignant</TableHead>
                      <TableHead>Résumé du CV</TableHead>
                      <TableHead className="text-center">Heures proposées</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead className="pr-4 text-right">{o.etat === "EN_ATTENTE" ? "Décision" : o.etat === "REFUSEE" ? "Motif de refus" : ""}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {parEtat(o.etat).length === 0 ? (
                      <EmptyRow colSpan={5} message={q ? "Aucune demande ne correspond à la recherche." : `Aucune demande ${o.vide}.`} />
                    ) : (
                      parEtat(o.etat).map((d) => (
                        <TableRow key={d.id}>
                          <TableCell className="pl-4">
                            <Link href={`/enseignants/${d.enseignant.id}`} className="font-medium hover:underline">
                              {d.enseignant.nom} {d.enseignant.prenom}
                            </Link>
                            <div className="text-xs text-muted-foreground">{d.enseignant.specialite}</div>
                          </TableCell>
                          <TableCell className="max-w-md text-sm whitespace-normal">
                            {d.cv}
                            {d.cvFichier && (
                              <a href={`/api/cv/${d.id}`} target="_blank" className="ml-2 inline-flex items-center gap-1 text-primary hover:underline">
                                <FileText className="size-3.5" /> CV (PDF)
                              </a>
                            )}
                          </TableCell>
                          <TableCell className="text-center">{d.nbHeuresPropose} h</TableCell>
                          <TableCell>{formatDate(d.dateDemande)}</TableCell>
                          <TableCell className="pr-4">
                            {d.etat === "EN_ATTENTE" ? (
                              <div className="flex justify-end gap-2">
                                <AccepterEnseignementButton demandeId={d.id} />
                                <RefuserEnseignementDialog demandeId={d.id} enseignant={`${d.enseignant.prenom} ${d.enseignant.nom}`} />
                              </div>
                            ) : (
                              <div className="text-right text-sm">{d.motifRefus ?? ""}</div>
                            )}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
