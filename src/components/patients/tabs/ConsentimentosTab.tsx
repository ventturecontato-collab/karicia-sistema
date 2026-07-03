import type { PatientRow } from "@/hooks/usePatients";
import PatientConsentsSection from "@/components/consent/PatientConsentsSection";

const ConsentimentosTab = ({ patient }: { patient: PatientRow }) => {
  return (
    <PatientConsentsSection
      patientId={patient.id}
      patientName={patient.full_name}
      patientCpf={patient.cpf}
    />
  );
};

export default ConsentimentosTab;
