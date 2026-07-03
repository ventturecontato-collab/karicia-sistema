-- Facial Protocols: injection mapping for aesthetic procedures
-- Mirrors odontogram architecture for facial aesthetic applications

-- 1. Aesthetic products catalog (per-clinic)
create table if not exists aesthetic_products_catalog (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  name text not null,
  brand text,
  type text not null check (type in ('toxina', 'preenchedor', 'bioestimulador', 'skinbooster', 'enzima', 'outro')),
  default_unit text not null default 'U',
  default_dosage numeric,
  lot_tracking boolean default false,
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index idx_apc_clinic on aesthetic_products_catalog(clinic_id);

alter table aesthetic_products_catalog enable row level security;

create policy "Users can manage products in their clinic"
  on aesthetic_products_catalog for all
  using (
    clinic_id in (
      select clinic_id from profiles where user_id = auth.uid()
      union
      select active_clinic_id from profiles where user_id = auth.uid()
    )
  )
  with check (
    clinic_id in (
      select clinic_id from profiles where user_id = auth.uid()
      union
      select active_clinic_id from profiles where user_id = auth.uid()
    )
  );

create trigger set_updated_at_aesthetic_products
  before update on aesthetic_products_catalog
  for each row execute function public.update_updated_at_column();

-- 2. Facial protocols (linked to consultation/patient)
create table if not exists facial_protocols (
  id uuid primary key default gen_random_uuid(),
  consultation_id uuid references consultations(id) on delete set null,
  patient_id uuid not null references patients(id) on delete cascade,
  clinic_id uuid not null references clinics(id) on delete cascade,
  professional_id uuid references professionals(id),
  protocol_type text not null default 'application'
    check (protocol_type in ('application', 'planning', 'followup')),
  total_units numeric default 0,
  total_ml numeric default 0,
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index idx_fp_patient on facial_protocols(patient_id);
create index idx_fp_clinic_date on facial_protocols(clinic_id, created_at desc);

alter table facial_protocols enable row level security;

create policy "Users can manage protocols in their clinic"
  on facial_protocols for all
  using (
    clinic_id in (
      select clinic_id from profiles where user_id = auth.uid()
      union
      select active_clinic_id from profiles where user_id = auth.uid()
    )
  )
  with check (
    clinic_id in (
      select clinic_id from profiles where user_id = auth.uid()
      union
      select active_clinic_id from profiles where user_id = auth.uid()
    )
  );

create trigger set_updated_at_facial_protocols
  before update on facial_protocols
  for each row execute function public.update_updated_at_column();

-- 3. Injection points on the face map
create table if not exists facial_protocol_points (
  id uuid primary key default gen_random_uuid(),
  protocol_id uuid not null references facial_protocols(id) on delete cascade,
  x_position numeric not null,
  y_position numeric not null,
  face_view text not null check (face_view in ('front', 'left_profile', 'right_profile')),
  product_id uuid references aesthetic_products_catalog(id) on delete set null,
  product_name text not null,
  dosage numeric not null,
  unit text not null default 'U',
  depth text check (depth in ('intradermica', 'subdermica', 'supraperiostal', 'intramuscular')),
  technique text check (technique in ('bolus', 'retrolinear', 'leque', 'canula', 'microponto')),
  zone text,
  notes text,
  created_at timestamptz default now()
);

create index idx_fpp_protocol on facial_protocol_points(protocol_id);

alter table facial_protocol_points enable row level security;

create policy "Users can manage points via protocol clinic access"
  on facial_protocol_points for all
  using (
    protocol_id in (
      select id from facial_protocols where clinic_id in (
        select clinic_id from profiles where user_id = auth.uid()
        union
        select active_clinic_id from profiles where user_id = auth.uid()
      )
    )
  )
  with check (
    protocol_id in (
      select id from facial_protocols where clinic_id in (
        select clinic_id from profiles where user_id = auth.uid()
        union
        select active_clinic_id from profiles where user_id = auth.uid()
      )
    )
  );

-- 4. Audit history (mirrors odontogram_history)
create table if not exists facial_protocol_history (
  id uuid primary key default gen_random_uuid(),
  protocol_id uuid not null references facial_protocols(id) on delete cascade,
  action text not null,
  point_data jsonb,
  performed_by uuid references auth.users(id),
  created_at timestamptz default now()
);

create index idx_fph_protocol on facial_protocol_history(protocol_id);

alter table facial_protocol_history enable row level security;

create policy "Users can view history via protocol clinic access"
  on facial_protocol_history for all
  using (
    protocol_id in (
      select id from facial_protocols where clinic_id in (
        select clinic_id from profiles where user_id = auth.uid()
        union
        select active_clinic_id from profiles where user_id = auth.uid()
      )
    )
  )
  with check (
    protocol_id in (
      select id from facial_protocols where clinic_id in (
        select clinic_id from profiles where user_id = auth.uid()
        union
        select active_clinic_id from profiles where user_id = auth.uid()
      )
    )
  );

-- 5. Seed common aesthetic products (system defaults, clinic_id is null-like approach)
-- These will be copied per clinic on first use via application logic
