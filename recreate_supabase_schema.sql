-- Replicate Siddhitva Physiotherapy Clinic Supabase Schema
-- Run this in the Supabase SQL Editor of your new project.

-- 1. Create custom types
CREATE TYPE user_role AS ENUM ('doctor', 'patient', 'admin');
CREATE TYPE appointment_status AS ENUM ('pending', 'confirmed', 'completed', 'cancelled');
CREATE TYPE bill_status AS ENUM ('unpaid', 'paid');

-- 2. Create Services Table
CREATE TABLE public.services (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT true,
    sort_order INTEGER DEFAULT 0,
    icon_name TEXT DEFAULT 'default',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. Create Profiles Table (extends auth.users)
CREATE TABLE public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    age INTEGER,
    gender TEXT,
    phone TEXT,
    email TEXT,
    occupation TEXT,
    address TEXT,
    role TEXT DEFAULT 'patient',
    referral_source TEXT,
    emergency_contact JSONB,
    medical_info JSONB,
    total_sessions_planned INTEGER DEFAULT 0,
    uhid TEXT,
    fcm_tokens JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. Create Appointments Table
CREATE TABLE public.appointments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    patient_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    doctor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    guest_name TEXT,
    service_id UUID REFERENCES public.services(id) ON DELETE SET NULL,
    service_name TEXT,
    appointment_date DATE NOT NULL,
    time_slot TEXT,
    notes TEXT,
    status TEXT DEFAULT 'pending',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 5. Create Billing Table
CREATE TABLE public.billing (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    patient_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    invoice_no TEXT,
    diagnosis TEXT,
    treatment_period TEXT,
    amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    bill_date DATE DEFAULT CURRENT_DATE,
    payment_method TEXT,
    status TEXT DEFAULT 'unpaid',
    description TEXT,
    items JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 6. Create Testimonials Table
CREATE TABLE public.testimonials (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    patient_name TEXT NOT NULL,
    patient_initials TEXT,
    treatment_type TEXT,
    rating INTEGER DEFAULT 5,
    text TEXT NOT NULL,
    is_published BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 7. Create Session Summaries Table
CREATE TABLE public.session_summaries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    patient_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    doctor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    session_number INTEGER,
    session_date DATE,
    session_time TEXT,
    duration_mins INTEGER DEFAULT 45,
    pain_score_before INTEGER,
    pain_score_after INTEGER,
    symptoms TEXT,
    observation_notes TEXT,
    electrotherapy JSONB,
    manual_therapy_notes TEXT,
    precautions TEXT,
    next_visit_date DATE,
    recommended_frequency TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 8. Create Doctor Schedule Table
CREATE TABLE public.doctor_schedule (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    doctor_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    day_of_week TEXT NOT NULL,
    is_working BOOLEAN DEFAULT true,
    start_time TIME,
    end_time TIME,
    UNIQUE(doctor_id, day_of_week)
);

-- 9. Setup Auth Trigger for Profiles
-- This creates a profile row every time someone signs up via Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, role)
  VALUES (
    new.id, 
    COALESCE(new.raw_user_meta_data->>'full_name', 'Unknown User'), 
    new.email,
    'patient'
  );
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- 10. Enable Row Level Security (RLS)
-- (Setting baseline permissive policies so your app can run immediately,
--  you should lock these down based on 'role' in production!)
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billing ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.testimonials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_summaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctor_schedule ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read/write" ON public.services FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public read/write" ON public.profiles FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public read/write" ON public.appointments FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public read/write" ON public.billing FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public read/write" ON public.testimonials FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public read/write" ON public.session_summaries FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public read/write" ON public.doctor_schedule FOR ALL USING (true) WITH CHECK (true);
