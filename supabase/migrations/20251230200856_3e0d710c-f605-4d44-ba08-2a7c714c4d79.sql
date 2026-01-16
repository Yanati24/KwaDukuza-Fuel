-- Create roles enum
CREATE TYPE public.app_role AS ENUM ('admin', 'owner', 'attendant');

-- Create user roles table (security best practice - roles in separate table)
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role app_role NOT NULL,
  UNIQUE (user_id, role)
);

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Security definer function for role checking
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

-- Profiles table for user details
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Taxi owners table
CREATE TABLE public.taxi_owners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  owner_name TEXT NOT NULL,
  contact_number TEXT,
  email TEXT,
  address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.taxi_owners ENABLE ROW LEVEL SECURITY;

-- Vehicles table (taxis)
CREATE TABLE public.vehicles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID REFERENCES public.taxi_owners(id) ON DELETE CASCADE NOT NULL,
  registration_number TEXT NOT NULL UNIQUE,
  disc_number TEXT NOT NULL UNIQUE,
  make TEXT,
  model TEXT,
  year INTEGER,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;

-- Fuel transactions table
CREATE TABLE public.fuel_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id UUID REFERENCES public.vehicles(id) ON DELETE CASCADE NOT NULL,
  attendant_id UUID REFERENCES auth.users(id) NOT NULL,
  litres DECIMAL(10, 2) NOT NULL,
  price_per_litre DECIMAL(10, 2) NOT NULL,
  total_amount DECIMAL(10, 2) NOT NULL,
  rebate_amount DECIMAL(10, 2) NOT NULL DEFAULT 0,
  meter_reading_before DECIMAL(12, 2),
  meter_reading_after DECIMAL(12, 2),
  disc_scan_verified BOOLEAN NOT NULL DEFAULT false,
  meter_scan_verified BOOLEAN NOT NULL DEFAULT false,
  notes TEXT,
  transaction_date TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.fuel_transactions ENABLE ROW LEVEL SECURITY;

-- Rebate settings table
CREATE TABLE public.rebate_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rebate_per_litre DECIMAL(10, 2) NOT NULL DEFAULT 1.00,
  effective_from TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.rebate_settings ENABLE ROW LEVEL SECURITY;

-- RLS Policies

-- User roles policies
CREATE POLICY "Users can view their own roles"
ON public.user_roles FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Admins can manage all roles"
ON public.user_roles FOR ALL
USING (public.has_role(auth.uid(), 'admin'));

-- Profiles policies
CREATE POLICY "Users can view their own profile"
ON public.profiles FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own profile"
ON public.profiles FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own profile"
ON public.profiles FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can view all profiles"
ON public.profiles FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));

-- Taxi owners policies
CREATE POLICY "Owners can view their own record"
ON public.taxi_owners FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Admins can manage all owners"
ON public.taxi_owners FOR ALL
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Attendants can view all owners"
ON public.taxi_owners FOR SELECT
USING (public.has_role(auth.uid(), 'attendant'));

-- Vehicles policies
CREATE POLICY "Owners can view their own vehicles"
ON public.vehicles FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.taxi_owners 
    WHERE taxi_owners.id = vehicles.owner_id 
    AND taxi_owners.user_id = auth.uid()
  )
);

CREATE POLICY "Admins can manage all vehicles"
ON public.vehicles FOR ALL
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Attendants can view all vehicles"
ON public.vehicles FOR SELECT
USING (public.has_role(auth.uid(), 'attendant'));

-- Fuel transactions policies
CREATE POLICY "Owners can view their vehicles transactions"
ON public.fuel_transactions FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.vehicles v
    JOIN public.taxi_owners o ON o.id = v.owner_id
    WHERE v.id = fuel_transactions.vehicle_id 
    AND o.user_id = auth.uid()
  )
);

CREATE POLICY "Attendants can insert transactions"
ON public.fuel_transactions FOR INSERT
WITH CHECK (public.has_role(auth.uid(), 'attendant') OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Attendants can view their transactions"
ON public.fuel_transactions FOR SELECT
USING (attendant_id = auth.uid());

CREATE POLICY "Admins can manage all transactions"
ON public.fuel_transactions FOR ALL
USING (public.has_role(auth.uid(), 'admin'));

-- Rebate settings policies
CREATE POLICY "Everyone can view rebate settings"
ON public.rebate_settings FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Admins can manage rebate settings"
ON public.rebate_settings FOR ALL
USING (public.has_role(auth.uid(), 'admin'));

-- Trigger for updating timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_profiles_updated_at
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_taxi_owners_updated_at
BEFORE UPDATE ON public.taxi_owners
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_vehicles_updated_at
BEFORE UPDATE ON public.vehicles
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Function to handle new user creation
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, full_name, email)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', 'User'),
    NEW.email
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Insert default rebate setting
INSERT INTO public.rebate_settings (rebate_per_litre) VALUES (1.00);