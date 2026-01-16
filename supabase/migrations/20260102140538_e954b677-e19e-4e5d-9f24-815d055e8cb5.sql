-- Drop and recreate the view with SECURITY INVOKER (default, explicit for clarity)
DROP VIEW IF EXISTS public.consumption_analytics;

CREATE VIEW public.consumption_analytics
WITH (security_invoker = true)
AS
SELECT 
    date_trunc('day'::text, ft.transaction_date) AS day,
    date_trunc('week'::text, ft.transaction_date) AS week,
    date_trunc('month'::text, ft.transaction_date) AS month,
    v.id AS vehicle_id,
    v.registration_number,
    v.disc_number,
    o.id AS owner_id,
    o.owner_name,
    sum(ft.litres) AS total_litres,
    sum(ft.total_amount) AS total_amount,
    sum(ft.rebate_amount) AS total_rebate,
    count(*) AS transaction_count,
    avg(ft.litres) AS avg_litres_per_transaction
FROM ((fuel_transactions ft
    JOIN vehicles v ON ((ft.vehicle_id = v.id)))
    JOIN taxi_owners o ON ((v.owner_id = o.id)))
GROUP BY 
    (date_trunc('day'::text, ft.transaction_date)), 
    (date_trunc('week'::text, ft.transaction_date)), 
    (date_trunc('month'::text, ft.transaction_date)), 
    v.id, v.registration_number, v.disc_number, 
    o.id, o.owner_name;