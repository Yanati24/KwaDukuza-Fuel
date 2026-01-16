-- Remove the overly permissive authentication-only policy
-- The existing policies for admins and user-specific access are sufficient
DROP POLICY IF EXISTS "Require authentication for profiles" ON public.profiles;