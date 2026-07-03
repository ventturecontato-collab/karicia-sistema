-- Performance indices for frequent queries

-- Patients: clinic + name search
CREATE INDEX IF NOT EXISTS idx_patients_clinic_fullname ON patients(clinic_id, full_name);

-- Appointments: clinic + date (agenda views)
CREATE INDEX IF NOT EXISTS idx_appointments_clinic_date ON appointments(clinic_id, date);

-- Appointments: professional + date (conflict detection)
CREATE INDEX IF NOT EXISTS idx_appointments_professional_date ON appointments(professional_id, date);

-- Financial transactions: clinic + date + type (dashboard/financeiro)
CREATE INDEX IF NOT EXISTS idx_financial_transactions_clinic_date_type ON financial_transactions(clinic_id, date, type);

-- Leads: clinic + stage (kanban board)
CREATE INDEX IF NOT EXISTS idx_leads_clinic_stage ON leads(clinic_id, stage);

-- Lead messages: lead + created_at (chat ordering)
CREATE INDEX IF NOT EXISTS idx_lead_messages_lead_created ON lead_messages(lead_id, created_at);

-- Consultations: clinic + status (consultation lists)
CREATE INDEX IF NOT EXISTS idx_consultations_clinic_status ON consultations(clinic_id, status);

-- Prescriptions: consultation_id (prescription lookup)
CREATE INDEX IF NOT EXISTS idx_prescriptions_consultation ON prescriptions(consultation_id);
