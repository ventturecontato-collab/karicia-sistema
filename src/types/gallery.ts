export interface GalleryPhoto {
  id: string;
  clinic_id: string;
  patient_id: string;
  professional_id: string | null;
  procedure_type: string;
  before_image_url: string;
  after_image_url: string;
  simulation_id: string | null;
  consent_given: boolean;
  consent_date: string | null;
  description: string | null;
  tags: string[];
  is_public: boolean;
  treatment_date: string | null;
  days_after: number | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface GalleryFilters {
  procedureType?: string;
  professionalId?: string;
  page: number;
  pageSize: number;
}

export const GALLERY_PROCEDURE_TYPES = [
  "Botox",
  "Preenchimento Labial",
  "Preenchimento Malar",
  "Harmonizacao Facial",
  "Rinomodelacao",
  "Bioestimulador",
  "Lipo de Papada",
  "Fios de PDO",
  "Skinbooster",
  "Peeling",
  "Microagulhamento",
  "Outro",
] as const;
