import { useState, useMemo } from "react";
import { Cake, MessageCircle } from "lucide-react";

import { DataTable } from "@/components/shared/DataTable";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import PatientAvatar from "@/components/patients/PatientAvatar";
import { useAuth } from "@/hooks/useAuth";
import { useBirthdayPatients, type BirthdayPatient } from "@/hooks/usePatientReports";
import { waMeUrl } from "@/lib/whatsapp";
import { formatPhone } from "@/utils/formatters";
import type { DataTableColumn, RowAction } from "@/components/shared/types";

const MONTHS = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

const BirthdayList = () => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id ?? "";
  const [month, setMonth] = useState(new Date().getMonth() + 1); // 1–12
  const { data: patients = [], isLoading } = useBirthdayPatients(month);

  const openWa = (p: BirthdayPatient) => {
    const url = waMeUrl(p.phone, `Olá ${p.full_name.split(" ")[0]}! 🎉`);
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  };

  const columns: DataTableColumn<BirthdayPatient>[] = useMemo(
    () => [
      {
        key: "nome",
        header: "Paciente",
        render: (p) => (
          <div className="flex items-center gap-3">
            <PatientAvatar
              patientId={p.id}
              clinicId={clinicId}
              photoUrl={p.photo_url}
              fullName={p.full_name}
              size="sm"
            />
            <span className="truncate font-medium text-foreground">{p.full_name}</span>
          </div>
        ),
      },
      {
        key: "dia",
        header: "Dia",
        render: (p) => (
          <span className="inline-flex items-center gap-1.5 text-sm">
            <Cake className="h-3.5 w-3.5 text-primary" />
            {String(p.day).padStart(2, "0")}/{String(month).padStart(2, "0")}
          </span>
        ),
      },
      {
        key: "idade",
        header: "Faz",
        render: (p) => {
          // Idade que completa neste aniversário = ano atual − ano de nascimento.
          const birthYear = Number(p.date_of_birth.slice(0, 4));
          const turningAge = new Date().getFullYear() - birthYear;
          return (
            <span className="text-sm text-muted-foreground">
              {birthYear ? `${turningAge} anos` : "—"}
            </span>
          );
        },
      },
      {
        key: "telefone",
        header: "Telefone",
        align: "right",
        render: (p) =>
          p.phone ? (
            <span className="text-sm tabular-nums">{formatPhone(p.phone)}</span>
          ) : (
            <span className="text-sm text-muted-foreground">—</span>
          ),
      },
    ],
    [clinicId, month],
  );

  const rowActions: RowAction<BirthdayPatient>[] = [
    {
      label: "Parabenizar no WhatsApp",
      icon: MessageCircle,
      onClick: openWa,
      hidden: (p) => !waMeUrl(p.phone),
    },
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Label className="text-sm text-muted-foreground">Mês de aniversário</Label>
        <Select value={String(month)} onValueChange={(v) => setMonth(Number(v))}>
          <SelectTrigger className="w-[160px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MONTHS.map((m, i) => (
              <SelectItem key={m} value={String(i + 1)}>
                {m}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <DataTable
        data={patients}
        columns={columns}
        getRowId={(p) => p.id}
        title="Aniversariantes"
        count={patients.length}
        isLoading={isLoading}
        rowActions={rowActions}
        emptyIcon={Cake}
        emptyTitle="Nenhum aniversariante neste mês"
        emptyDescription="Troque o mês para ver outros aniversários."
      />
    </div>
  );
};

export default BirthdayList;
