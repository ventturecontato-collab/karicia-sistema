-- Consent Forms: digital informed consent for aesthetic procedures
-- Templates per procedure type + signed patient consents with PDF generation

-- 1. Consent templates (per-clinic, with system defaults)
create table if not exists consent_templates (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid references clinics(id) on delete cascade,
  title text not null,
  procedure_type text,
  content_html text not null,
  version integer not null default 1,
  is_active boolean not null default true,
  created_by uuid references auth.users(id),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index idx_ct_clinic on consent_templates(clinic_id);

alter table consent_templates enable row level security;

create policy "Users can manage consent templates in their clinic"
  on consent_templates for all
  using (
    clinic_id is null or clinic_id in (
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

create trigger set_updated_at_consent_templates
  before update on consent_templates
  for each row execute function public.update_updated_at_column();

-- 2. Patient consents (signed, immutable records)
create table if not exists patient_consents (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  clinic_id uuid not null references clinics(id) on delete cascade,
  consultation_id uuid references consultations(id) on delete set null,
  template_id uuid references consent_templates(id) on delete set null,
  professional_id uuid references professionals(id),
  rendered_content_html text not null,
  signature_image_url text not null,
  signed_at timestamptz not null default now(),
  ip_address text,
  user_agent text,
  witness_name text,
  pdf_url text,
  revoked_at timestamptz,
  revoked_reason text,
  created_at timestamptz default now()
);

create index idx_pc_patient on patient_consents(patient_id);
create index idx_pc_clinic_date on patient_consents(clinic_id, signed_at desc);

alter table patient_consents enable row level security;

create policy "Users can view consents from their clinic"
  on patient_consents for select
  using (
    clinic_id in (
      select clinic_id from profiles where user_id = auth.uid()
      union
      select active_clinic_id from profiles where user_id = auth.uid()
    )
  );

create policy "Users can insert consents in their clinic"
  on patient_consents for insert
  with check (
    clinic_id in (
      select clinic_id from profiles where user_id = auth.uid()
      union
      select active_clinic_id from profiles where user_id = auth.uid()
    )
  );

create policy "Users can update consents in their clinic"
  on patient_consents for update
  using (
    clinic_id in (
      select clinic_id from profiles where user_id = auth.uid()
      union
      select active_clinic_id from profiles where user_id = auth.uid()
    )
  );

-- 3. Seed default consent templates (clinic_id = null = system defaults)
insert into consent_templates (clinic_id, title, procedure_type, content_html, version) values
  (null, 'Termo de Consentimento - Toxina Botulinica', 'Botox', '<h2>Termo de Consentimento Informado</h2><h3>Aplicacao de Toxina Botulinica</h3><p>Eu, <strong>{{patient_name}}</strong>, portador(a) do CPF <strong>{{patient_cpf}}</strong>, declaro que fui informado(a) pelo(a) Dr(a). <strong>{{professional_name}}</strong> sobre o procedimento de aplicacao de toxina botulinica ao qual serei submetido(a) na data de <strong>{{procedure_date}}</strong>.</p><h4>Sobre o Procedimento</h4><p>A toxina botulinica e uma proteina purificada que, quando injetada em pequenas doses nos musculos, provoca relaxamento muscular temporario, suavizando linhas de expressao e rugas dinamicas.</p><h4>Resultados Esperados</h4><p>Os resultados comecam a aparecer entre 3 a 7 dias apos a aplicacao, com efeito maximo em 15 dias. A duracao media e de 4 a 6 meses, podendo variar de acordo com o metabolismo individual.</p><h4>Possiveis Efeitos Colaterais</h4><ul><li>Dor, edema ou equimose no local da aplicacao</li><li>Cefaleia temporaria</li><li>Assimetria facial transitoria</li><li>Ptose palpebral (rara)</li></ul><h4>Contraindicacoes</h4><p>Informei ao profissional sobre meu historico medico completo, incluindo gestacao, amamentacao, doencas neuromusculares e uso de medicamentos.</p><p><strong>Declaro que li, compreendi e concordo com todas as informacoes acima.</strong></p>', 1),

  (null, 'Termo de Consentimento - Preenchimento com Acido Hialuronico', 'Preenchimento Labial', '<h2>Termo de Consentimento Informado</h2><h3>Preenchimento com Acido Hialuronico</h3><p>Eu, <strong>{{patient_name}}</strong>, portador(a) do CPF <strong>{{patient_cpf}}</strong>, declaro que fui informado(a) pelo(a) Dr(a). <strong>{{professional_name}}</strong> sobre o procedimento de preenchimento com acido hialuronico ao qual serei submetido(a) na data de <strong>{{procedure_date}}</strong>.</p><h4>Sobre o Procedimento</h4><p>O acido hialuronico e uma substancia biocompativel injetavel utilizada para restaurar volume, contornar e hidratar areas faciais. O produto e reabsorvivel pelo organismo.</p><h4>Resultados Esperados</h4><p>Os resultados sao imediatos, com edema inicial que reduz em 48-72 horas. A duracao varia de 8 a 18 meses dependendo do produto e area tratada.</p><h4>Possiveis Efeitos Colaterais</h4><ul><li>Edema, eritema e equimose no local</li><li>Assimetria (corrigivel em retorno)</li><li>Nodulos palpaveis</li><li>Necrose vascular (rara, requer atendimento imediato)</li></ul><p><strong>Declaro que li, compreendi e concordo com todas as informacoes acima.</strong></p>', 1),

  (null, 'Termo de Consentimento - Bioestimulador de Colageno', 'Bioestimulador', '<h2>Termo de Consentimento Informado</h2><h3>Bioestimulador de Colageno</h3><p>Eu, <strong>{{patient_name}}</strong>, portador(a) do CPF <strong>{{patient_cpf}}</strong>, declaro que fui informado(a) pelo(a) Dr(a). <strong>{{professional_name}}</strong> sobre o procedimento de bioestimulacao de colageno na data de <strong>{{procedure_date}}</strong>.</p><h4>Sobre o Procedimento</h4><p>O bioestimulador e uma substancia injetavel que estimula a producao natural de colageno pelo organismo, promovendo melhora progressiva da qualidade e firmeza da pele.</p><h4>Resultados Esperados</h4><p>Os resultados sao progressivos, com melhora visivel a partir de 30-60 dias. Podem ser necessarias 2 a 3 sessoes. Duracao de 18 a 24 meses.</p><h4>Possiveis Efeitos Colaterais</h4><ul><li>Edema e equimose no local da aplicacao</li><li>Nodulos subcutaneos (raros, geralmente reabsorvidos)</li><li>Assimetria temporaria</li></ul><p><strong>Declaro que li, compreendi e concordo com todas as informacoes acima.</strong></p>', 1),

  (null, 'Termo de Consentimento - Harmonizacao Facial', 'Harmonizacao Facial', '<h2>Termo de Consentimento Informado</h2><h3>Harmonizacao Orofacial</h3><p>Eu, <strong>{{patient_name}}</strong>, portador(a) do CPF <strong>{{patient_cpf}}</strong>, declaro que fui informado(a) pelo(a) Dr(a). <strong>{{professional_name}}</strong> sobre os procedimentos de harmonizacao orofacial aos quais serei submetido(a) na data de <strong>{{procedure_date}}</strong>.</p><h4>Sobre os Procedimentos</h4><p>A harmonizacao orofacial pode incluir combinacao de toxina botulinica, preenchimento com acido hialuronico, bioestimuladores e outros procedimentos para equilibrio e harmonia facial.</p><h4>Procedimentos Planejados</h4><p>{{procedure_details}}</p><h4>Possiveis Efeitos Colaterais</h4><ul><li>Edema, eritema e equimose nas areas tratadas</li><li>Assimetria temporaria</li><li>Sensibilidade local</li><li>Resultados diferentes do esperado</li></ul><p><strong>Declaro que li, compreendi e concordo com todas as informacoes acima. Autorizo a realizacao dos procedimentos descritos e a documentacao fotografica para fins de acompanhamento clinico.</strong></p>', 1),

  (null, 'Termo de Consentimento - Uso de Imagem', 'Uso de Imagem', '<h2>Termo de Autorizacao de Uso de Imagem</h2><p>Eu, <strong>{{patient_name}}</strong>, portador(a) do CPF <strong>{{patient_cpf}}</strong>, autorizo a clinica <strong>{{clinic_name}}</strong> e o(a) profissional <strong>{{professional_name}}</strong> a utilizar as fotografias e/ou videos realizados durante meu tratamento para os seguintes fins:</p><ul><li>Documentacao clinica e prontuario</li><li>Publicacao em portfolio profissional</li><li>Uso em redes sociais e materiais de divulgacao da clinica</li><li>Apresentacoes cientificas e academicas</li></ul><p>As imagens serao utilizadas de forma etica, podendo ser editadas para preservar minha identidade conforme minha preferencia abaixo:</p><p>[ ] Autorizo uso com identificacao facial<br>[ ] Autorizo uso apenas com ocultacao dos olhos<br>[ ] Autorizo uso apenas de forma anonimizada</p><p>Esta autorizacao pode ser revogada a qualquer momento mediante solicitacao por escrito.</p><p><strong>Data: {{procedure_date}}</strong></p>', 1);
