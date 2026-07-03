-- Procedure Simulations: AI-powered aesthetic procedure simulation
-- Stores patient photos, masks, prompts, and AI-generated results

create table if not exists procedure_simulations (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  clinic_id uuid not null references clinics(id) on delete cascade,
  created_by uuid references auth.users(id),
  original_image_url text not null,
  mask_image_url text,
  prompt text not null,
  result_image_url text,
  status text not null default 'pending'
    check (status in ('pending', 'processing', 'completed', 'failed')),
  procedure_type text,
  face_view text check (face_view in ('frontal', 'perfil_direito', 'perfil_esquerdo', '45_direito', '45_esquerdo')),
  notes text,
  fal_request_id text,
  error_message text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index idx_simulations_patient on procedure_simulations(patient_id);
create index idx_simulations_clinic_date on procedure_simulations(clinic_id, created_at desc);

-- RLS
alter table procedure_simulations enable row level security;

create policy "Users can view simulations from their clinic"
  on procedure_simulations for select
  using (
    clinic_id in (
      select clinic_id from profiles where user_id = auth.uid()
      union
      select active_clinic_id from profiles where user_id = auth.uid()
    )
  );

create policy "Users can insert simulations in their clinic"
  on procedure_simulations for insert
  with check (
    clinic_id in (
      select clinic_id from profiles where user_id = auth.uid()
      union
      select active_clinic_id from profiles where user_id = auth.uid()
    )
  );

create policy "Users can update simulations in their clinic"
  on procedure_simulations for update
  using (
    clinic_id in (
      select clinic_id from profiles where user_id = auth.uid()
      union
      select active_clinic_id from profiles where user_id = auth.uid()
    )
  );

create policy "Users can delete simulations in their clinic"
  on procedure_simulations for delete
  using (
    clinic_id in (
      select clinic_id from profiles where user_id = auth.uid()
      union
      select active_clinic_id from profiles where user_id = auth.uid()
    )
  );

-- Auto-update updated_at
create trigger set_updated_at_procedure_simulations
  before update on procedure_simulations
  for each row execute function public.update_updated_at_column();
