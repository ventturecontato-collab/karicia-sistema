-- Gallery Photos: before/after portfolio for aesthetic procedures
-- Organized by procedure type with patient consent tracking

create table if not exists gallery_photos (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid references professionals(id),
  procedure_type text not null,
  before_image_url text not null,
  after_image_url text not null,
  simulation_id uuid references procedure_simulations(id) on delete set null,
  consent_given boolean not null default false,
  consent_date timestamptz,
  description text,
  tags text[] default '{}',
  is_public boolean default false,
  treatment_date date,
  days_after integer,
  created_by uuid references auth.users(id),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index idx_gallery_clinic_type on gallery_photos(clinic_id, procedure_type);
create index idx_gallery_patient on gallery_photos(patient_id);

alter table gallery_photos enable row level security;

create policy "Users can view gallery photos from their clinic"
  on gallery_photos for select
  using (
    clinic_id in (
      select clinic_id from profiles where user_id = auth.uid()
      union
      select active_clinic_id from profiles where user_id = auth.uid()
    )
  );

create policy "Users can insert gallery photos in their clinic"
  on gallery_photos for insert
  with check (
    clinic_id in (
      select clinic_id from profiles where user_id = auth.uid()
      union
      select active_clinic_id from profiles where user_id = auth.uid()
    )
  );

create policy "Users can update gallery photos in their clinic"
  on gallery_photos for update
  using (
    clinic_id in (
      select clinic_id from profiles where user_id = auth.uid()
      union
      select active_clinic_id from profiles where user_id = auth.uid()
    )
  );

create policy "Users can delete gallery photos in their clinic"
  on gallery_photos for delete
  using (
    clinic_id in (
      select clinic_id from profiles where user_id = auth.uid()
      union
      select active_clinic_id from profiles where user_id = auth.uid()
    )
  );

create trigger set_updated_at_gallery_photos
  before update on gallery_photos
  for each row execute function public.update_updated_at_column();
