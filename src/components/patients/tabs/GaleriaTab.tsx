import type { PatientRow } from "@/hooks/usePatients";
import PatientGallerySection from "@/components/gallery/PatientGallerySection";

const GaleriaTab = ({ patient }: { patient: PatientRow }) => {
  return <PatientGallerySection patientId={patient.id} patientName={patient.full_name} />;
};

export default GaleriaTab;
