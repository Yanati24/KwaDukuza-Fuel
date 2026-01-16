-- Add policy to prevent anonymous access to profiles table
-- This ensures only authenticated users can access profile data
CREATE POLICY "Require authentication for profiles"
ON public.profiles
FOR SELECT
USING (auth.uid() IS NOT NULL);