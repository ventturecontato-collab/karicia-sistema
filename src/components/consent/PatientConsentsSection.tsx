import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { FileText, Plus, Download, Ban, CheckCircle2, XCircle } from "lucide-react";
import { usePatientConsents, useRevokeConsent } from "@/hooks/useConsents";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { PatientConsent } from "@/types/consent";
import ConsentFormDialog from "./ConsentFormDialog";

interface Props {
  patientId: string;
  patientName: string;
  patientCpf?: string | null;
  clinicName?: string;
  professionalName?: string;
  professionalId?: string;
}

export default function PatientConsentsSection({
  patientId,
  patientName,
  patientCpf,
  clinicName,
  professionalName,
  professionalId,
}: Props) {
  const { data: consents = [], isLoading } = usePatientConsents(patientId);
  const revokeMutation = useRevokeConsent();
  const [formOpen, setFormOpen] = useState(false);
  const [revokeReason, setRevokeReason] = useState("");

  const handleDownloadPdf = async (consent: PatientConsent) => {
    if (!consent.pdf_url) return;
    try {
      const { data } = await supabase.storage.from("patient-files").createSignedUrl(consent.pdf_url, 3600);
      if (data?.signedUrl) {
        const link = document.createElement("a");
        link.href = data.signedUrl;
        link.download = `consentimento-${consent.id.slice(0, 8)}.pdf`;
        link.click();
      }
    } catch (err) {
      console.error("[PatientConsentsSection] Download failed:", err);
      toast.error("Erro ao baixar PDF do consentimento");
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <FileText className="h-4 w-4" />
              Consentimentos
            </CardTitle>
            <Button size="sm" className="gap-1" onClick={() => setFormOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Novo Consentimento
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 2 }).map((_, i) => (
                <Skeleton key={i} className="h-16 rounded-lg" />
              ))}
            </div>
          ) : consents.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <FileText className="h-8 w-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm">Nenhum consentimento assinado.</p>
              <Button variant="link" size="sm" onClick={() => setFormOpen(true)}>
                Criar primeiro consentimento
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              {consents.map((consent) => {
                const isRevoked = !!consent.revoked_at;
                return (
                  <div
                    key={consent.id}
                    className={`flex items-center justify-between p-3 rounded-lg border ${
                      isRevoked ? "bg-destructive/5 border-destructive/20" : "bg-card"
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        {isRevoked ? (
                          <Badge variant="destructive" className="text-[10px] gap-1">
                            <XCircle className="h-3 w-3" /> Revogado
                          </Badge>
                        ) : (
                          <Badge variant="default" className="text-[10px] gap-1 bg-green-600">
                            <CheckCircle2 className="h-3 w-3" /> Assinado
                          </Badge>
                        )}
                        <span className="text-xs text-muted-foreground">
                          {format(new Date(consent.signed_at), "dd/MM/yyyy 'as' HH:mm", { locale: ptBR })}
                        </span>
                      </div>
                      {consent.witness_name && (
                        <p className="text-[10px] text-muted-foreground">Testemunha: {consent.witness_name}</p>
                      )}
                      {isRevoked && consent.revoked_reason && (
                        <p className="text-[10px] text-destructive">Motivo: {consent.revoked_reason}</p>
                      )}
                    </div>

                    <div className="flex gap-1 shrink-0">
                      {consent.pdf_url && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 text-xs gap-1"
                          onClick={() => handleDownloadPdf(consent)}
                        >
                          <Download className="h-3 w-3" />
                          PDF
                        </Button>
                      )}
                      {!isRevoked && (
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 text-xs gap-1 text-destructive hover:text-destructive"
                            >
                              <Ban className="h-3 w-3" />
                              Revogar
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Revogar consentimento?</AlertDialogTitle>
                              <AlertDialogDescription>
                                O consentimento sera marcado como revogado. Esta acao nao pode ser desfeita.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <div className="py-2">
                              <Label className="text-sm">Motivo da revogacao</Label>
                              <Input
                                value={revokeReason}
                                onChange={(e) => setRevokeReason(e.target.value)}
                                placeholder="Ex: Paciente solicitou cancelamento"
                                className="mt-1"
                              />
                            </div>
                            <AlertDialogFooter>
                              <AlertDialogCancel onClick={() => setRevokeReason("")}>Cancelar</AlertDialogCancel>
                              <AlertDialogAction
                                disabled={!revokeReason.trim()}
                                onClick={() => {
                                  revokeMutation.mutate({
                                    id: consent.id,
                                    patientId: consent.patient_id,
                                    reason: revokeReason.trim(),
                                  });
                                  setRevokeReason("");
                                }}
                              >
                                Revogar
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <ConsentFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        patientId={patientId}
        patientName={patientName}
        patientCpf={patientCpf}
        clinicName={clinicName}
        professionalName={professionalName}
        professionalId={professionalId}
      />
    </div>
  );
}
