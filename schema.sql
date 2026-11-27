-- PostgreSQL 16 reference schema for NLPulse.
-- The FastAPI MVP can create tables using SQLAlchemy metadata locally.
-- Production deployments should use versioned Alembic migrations.

CREATE TYPE role AS ENUM ('PATIENT', 'DOCTOR', 'ADMIN');
CREATE TYPE appointmentstatus AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED', 'NEEDS_CLARIFICATION', 'COMPLETED', 'CANCELLED', 'EXPIRED');
CREATE TYPE reportstatus AS ENUM ('DRAFT', 'IN_REVIEW', 'FINALIZED', 'AMENDED');
CREATE TYPE paymentstatus AS ENUM ('PENDING', 'PAID', 'FAILED', 'REFUNDED');

CREATE TABLE users (
  id VARCHAR(36) PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  phone VARCHAR(30),
  password_hash VARCHAR(255) NOT NULL,
  role role NOT NULL DEFAULT 'PATIENT',
  preferred_language VARCHAR(10) NOT NULL DEFAULT 'en-IN',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX ix_users_email ON users(email);

CREATE TABLE doctor_profiles (
  id VARCHAR(36) PRIMARY KEY,
  user_id VARCHAR(36) NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  specialization VARCHAR(150) NOT NULL DEFAULT 'General Practitioner',
  qualifications TEXT NOT NULL DEFAULT '',
  experience_years INTEGER NOT NULL DEFAULT 0,
  consultation_fee NUMERIC(10,2) NOT NULL DEFAULT 0,
  rating NUMERIC(3,2) NOT NULL DEFAULT 0,
  verification_status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
  availability JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE appointments (
  id VARCHAR(36) PRIMARY KEY,
  patient_id VARCHAR(36) NOT NULL REFERENCES users(id),
  doctor_id VARCHAR(36) NOT NULL REFERENCES doctor_profiles(id),
  appointment_time TIMESTAMPTZ NOT NULL,
  status appointmentstatus NOT NULL DEFAULT 'PENDING',
  patient_symptoms TEXT NOT NULL DEFAULT '',
  acceptance_deadline TIMESTAMPTZ,
  doctor_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX ix_appointments_patient ON appointments(patient_id);
CREATE INDEX ix_appointments_doctor ON appointments(doctor_id);

CREATE TABLE medical_reports (
  id VARCHAR(36) PRIMARY KEY,
  appointment_id VARCHAR(36) NOT NULL UNIQUE REFERENCES appointments(id),
  patient_id VARCHAR(36) NOT NULL REFERENCES users(id),
  doctor_id VARCHAR(36) NOT NULL REFERENCES doctor_profiles(id),
  conditions TEXT NOT NULL DEFAULT '',
  diagnosis TEXT NOT NULL DEFAULT '',
  medications JSONB NOT NULL DEFAULT '[]'::jsonb,
  dosage_instructions TEXT NOT NULL DEFAULT '',
  pharmacy_details JSONB NOT NULL DEFAULT '{}'::jsonb,
  recommendations TEXT NOT NULL DEFAULT '',
  follow_up TEXT NOT NULL DEFAULT '',
  report_status reportstatus NOT NULL DEFAULT 'DRAFT',
  finalized_at TIMESTAMPTZ,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX ix_reports_appointment ON medical_reports(appointment_id);
CREATE INDEX ix_reports_patient ON medical_reports(patient_id);
CREATE INDEX ix_reports_doctor ON medical_reports(doctor_id);

CREATE TABLE prescriptions (
  id VARCHAR(36) PRIMARY KEY,
  report_id VARCHAR(36) NOT NULL REFERENCES medical_reports(id) ON DELETE CASCADE,
  medication_name VARCHAR(200) NOT NULL,
  dosage VARCHAR(200) NOT NULL,
  frequency VARCHAR(200) NOT NULL DEFAULT '',
  duration VARCHAR(100) NOT NULL DEFAULT '',
  instructions TEXT NOT NULL DEFAULT ''
);
CREATE INDEX ix_prescriptions_report ON prescriptions(report_id);

CREATE TABLE payments (
  id VARCHAR(36) PRIMARY KEY,
  patient_id VARCHAR(36) NOT NULL REFERENCES users(id),
  appointment_id VARCHAR(36) REFERENCES appointments(id),
  report_id VARCHAR(36) REFERENCES medical_reports(id),
  amount NUMERIC(10,2) NOT NULL,
  currency VARCHAR(3) NOT NULL DEFAULT 'INR',
  payment_type VARCHAR(30) NOT NULL DEFAULT 'CONSULTATION',
  gateway_order_id VARCHAR(150) UNIQUE,
  gateway_payment_id VARCHAR(150),
  status paymentstatus NOT NULL DEFAULT 'PENDING',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX ix_payments_patient ON payments(patient_id);
CREATE INDEX ix_payments_report ON payments(report_id);

CREATE TABLE ratings (
  id VARCHAR(36) PRIMARY KEY,
  patient_id VARCHAR(36) NOT NULL REFERENCES users(id),
  module VARCHAR(30) NOT NULL,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  feedback TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX ix_ratings_patient ON ratings(patient_id);

CREATE TABLE consultation_history (
  id VARCHAR(36) PRIMARY KEY,
  appointment_id VARCHAR(36) NOT NULL REFERENCES appointments(id),
  notes TEXT NOT NULL DEFAULT '',
  consultation_type VARCHAR(20) NOT NULL DEFAULT 'IN_PERSON',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX ix_history_appointment ON consultation_history(appointment_id);

CREATE TABLE video_recommendations (
  id VARCHAR(36) PRIMARY KEY,
  doctor_id VARCHAR(36) NOT NULL REFERENCES doctor_profiles(id),
  patient_id VARCHAR(36) NOT NULL REFERENCES users(id),
  report_id VARCHAR(36) REFERENCES medical_reports(id),
  title VARCHAR(250) NOT NULL,
  url TEXT NOT NULL,
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX ix_recommendations_doctor ON video_recommendations(doctor_id);
CREATE INDEX ix_recommendations_patient ON video_recommendations(patient_id);

CREATE TABLE consent_records (
  id VARCHAR(36) PRIMARY KEY,
  user_id VARCHAR(36) NOT NULL REFERENCES users(id),
  consent_type VARCHAR(60) NOT NULL,
  granted BOOLEAN NOT NULL,
  policy_version VARCHAR(30) NOT NULL DEFAULT '1.0',
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX ix_consent_user ON consent_records(user_id);

CREATE TABLE audit_events (
  id VARCHAR(36) PRIMARY KEY,
  actor_user_id VARCHAR(36) REFERENCES users(id),
  action VARCHAR(100) NOT NULL,
  resource_type VARCHAR(50) NOT NULL,
  resource_id VARCHAR(36),
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX ix_audit_actor ON audit_events(actor_user_id);
