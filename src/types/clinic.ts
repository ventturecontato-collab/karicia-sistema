export type AppRole =
  | 'platform_admin'
  | 'admin_corporativo'
  | 'diretor'
  | 'gestor_unidade'
  | 'gestao'
  | 'medico'
  | 'recepcao'
  | 'financeiro'
  | 'estoque'
  | 'usuario';

export type CorporateRole = 'admin_corporativo' | 'diretor';

export interface CorporateGroup {
  id: string;
  name: string;
  cnpj: string | null;
  logo_url: string | null;
  settings: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface UserClinicAssignment {
  id: string;
  user_id: string;
  clinic_id: string | null;
  corporate_group_id: string | null;
  role: AppRole;
  is_primary: boolean;
  created_at: string;
  updated_at: string;
}

export interface Profile {
  id: string;
  user_id: string;
  clinic_id: string | null;
  active_clinic_id: string | null;
  full_name: string;
  email: string;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface Clinic {
  id: string;
  name: string;
  cnpj: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  settings: Record<string, unknown>;
  corporate_group_id: string | null;
  status: string;
  latitude: number | null;
  longitude: number | null;
  city: string | null;
  state: string | null;
  created_at: string;
  updated_at: string;
}

export interface Patient {
  id: string;
  clinic_id: string;
  full_name: string;
  cpf: string | null;
  phone: string | null;
  email: string | null;
  date_of_birth: string | null;
  gender: string | null;
  address: string | null;
  insurance_name: string | null;
  insurance_number: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Appointment {
  id: string;
  clinic_id: string;
  patient_id: string;
  professional_id: string | null;
  date: string;
  duration_minutes: number;
  status: string;
  type: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface FinancialTransaction {
  id: string;
  clinic_id: string;
  appointment_id: string | null;
  type: string;
  amount: number;
  category: string | null;
  description: string | null;
  payment_method: string | null;
  date: string;
  status: string;
  due_date: string | null;
  payment_date: string | null;
  notes: string | null;
  created_at: string;
}

export interface FinancialGoal {
  id: string;
  clinic_id: string;
  period_type: string;
  period_start: string;
  period_end: string;
  target_amount: number;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface Lead {
  id: string;
  clinic_id: string;
  name: string;
  phone: string | null;
  email: string | null;
  status: string;
  stage: string;
  source: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface InventoryItem {
  id: string;
  clinic_id: string;
  name: string;
  description: string | null;
  quantity: number;
  min_quantity: number;
  ideal_quantity: number;
  unit: string;
  cost_per_unit: number | null;
  sale_price: number | null;
  category: string | null;
  subcategory: string | null;
  sku: string | null;
  location: string | null;
  lot_number: string | null;
  expiry_date: string | null;
  manufacturer: string | null;
  barcode: string | null;
  anvisa_registration: string | null;
  ncm: string | null;
  is_perishable: boolean;
  is_controlled: boolean;
  notes: string | null;
  tags: string[] | null;
  image_url: string | null;
  supplier_id: string | null;
  delivery_days: number | null;
  created_at: string;
  updated_at: string;
}

export interface Supplier {
  id: string;
  clinic_id: string;
  name: string;
  cnpj: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  contact_person: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface InventoryMovement {
  id: string;
  clinic_id: string;
  item_id: string;
  movement_type: "entrada" | "saida";
  quantity: number;
  unit_cost: number | null;
  total_cost: number | null;
  reason: string;
  lot_number: string | null;
  expiry_date: string | null;
  supplier_id: string | null;
  invoice_number: string | null;
  invoice_url: string | null;
  notes: string | null;
  performed_by: string | null;
  related_consultation_id: string | null;
  movement_date: string;
  created_at: string;
  item?: InventoryItem;
}

export interface PurchaseOrder {
  id: string;
  clinic_id: string;
  supplier_id: string | null;
  status: "rascunho" | "enviado" | "aguardando" | "recebido" | "cancelado";
  total_amount: number;
  notes: string | null;
  expected_delivery_date: string | null;
  received_date: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  supplier?: Supplier;
  items?: PurchaseOrderItem[];
}

export interface PurchaseOrderItem {
  id: string;
  order_id: string;
  item_id: string;
  quantity: number;
  unit_cost: number | null;
  total_cost: number | null;
  item?: InventoryItem;
}

export interface NavItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: AppRole[];
  corporateOnly?: boolean;
  unitOnly?: boolean;
}
