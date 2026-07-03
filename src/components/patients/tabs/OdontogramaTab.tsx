import type { PatientRow } from "@/hooks/usePatients";
import Odontograma from "@/components/odontograma/Odontograma";

const OdontogramaTab = ({ patient }: { patient: PatientRow }) => {
  return (
    <div className="pt-4">
      <Odontograma patientId={patient.id} />
    </div>
  );
};

export default OdontogramaTab;
