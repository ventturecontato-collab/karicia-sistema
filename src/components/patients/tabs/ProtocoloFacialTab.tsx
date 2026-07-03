import type { PatientRow } from "@/hooks/usePatients";
import FacialProtocol from "@/components/facial-protocol/FacialProtocol";

const ProtocoloFacialTab = ({ patient }: { patient: PatientRow }) => {
  return <FacialProtocol patientId={patient.id} />;
};

export default ProtocoloFacialTab;
