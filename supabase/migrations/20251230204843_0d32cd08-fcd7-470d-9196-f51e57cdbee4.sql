-- Drop the security definer view and recreate as regular view
DROP VIEW IF EXISTS public.consumption_analytics;

-- Recreate the view without SECURITY DEFINER (normal views inherit caller's permissions)
CREATE VIEW public.consumption_analytics AS
SELECT 
  DATE_TRUNC('day', ft.transaction_date) as day,
  DATE_TRUNC('week', ft.transaction_date) as week,
  DATE_TRUNC('month', ft.transaction_date) as month,
  v.id as vehicle_id,
  v.registration_number,
  v.disc_number,
  o.id as owner_id,
  o.owner_name,
  SUM(ft.litres) as total_litres,
  SUM(ft.total_amount) as total_amount,
  SUM(ft.rebate_amount) as total_rebate,
  COUNT(*) as transaction_count,
  AVG(ft.litres) as avg_litres_per_transaction
FROM public.fuel_transactions ft
JOIN public.vehicles v ON ft.vehicle_id = v.id
JOIN public.taxi_owners o ON v.owner_id = o.id
GROUP BY 
  DATE_TRUNC('day', ft.transaction_date),
  DATE_TRUNC('week', ft.transaction_date),
  DATE_TRUNC('month', ft.transaction_date),
  v.id, v.registration_number, v.disc_number,
  o.id, o.owner_name;