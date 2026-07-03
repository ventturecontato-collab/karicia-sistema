export interface Pipeline {
  id: string;
  clinic_id: string;
  name: string;
  description: string | null;
  color: string;
  position: number;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}
