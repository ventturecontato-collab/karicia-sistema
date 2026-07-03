export interface ConsentTemplate {
  id: string;
  clinic_id: string | null;
  title: string;
  procedure_type: string | null;
  content_html: string;
  version: number;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface PatientConsent {
  id: string;
  patient_id: string;
  clinic_id: string;
  consultation_id: string | null;
  template_id: string | null;
  professional_id: string | null;
  rendered_content_html: string;
  signature_image_url: string;
  signed_at: string;
  ip_address: string | null;
  user_agent: string | null;
  witness_name: string | null;
  pdf_url: string | null;
  revoked_at: string | null;
  revoked_reason: string | null;
  created_at: string;
}

export const CONSENT_VARIABLES = [
  { key: "{{patient_name}}", label: "Nome do Paciente" },
  { key: "{{patient_cpf}}", label: "CPF do Paciente" },
  { key: "{{professional_name}}", label: "Nome do Profissional" },
  { key: "{{clinic_name}}", label: "Nome da Clinica" },
  { key: "{{procedure_date}}", label: "Data do Procedimento" },
  { key: "{{procedure_details}}", label: "Detalhes do Procedimento" },
] as const;
