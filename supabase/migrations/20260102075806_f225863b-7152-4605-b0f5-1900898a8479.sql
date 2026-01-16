-- Make user_id nullable in taxi_owners to allow importing owners without user accounts
ALTER TABLE public.taxi_owners ALTER COLUMN user_id DROP NOT NULL;