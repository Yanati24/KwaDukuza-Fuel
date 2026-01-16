-- Create bulk fuel purchases table for procurement tracking
CREATE TABLE public.bulk_purchases (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  purchase_date TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  supplier_name TEXT,
  total_litres NUMERIC NOT NULL,
  price_per_litre NUMERIC NOT NULL,
  total_cost NUMERIC NOT NULL,
  remaining_litres NUMERIC NOT NULL,
  invoice_number TEXT,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create fuel inventory table for real-time stock tracking
CREATE TABLE public.fuel_inventory (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  current_stock_litres NUMERIC NOT NULL DEFAULT 0,
  last_reconciliation_date TIMESTAMP WITH TIME ZONE,
  last_meter_reading NUMERIC,
  notes TEXT,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_by UUID REFERENCES auth.users(id)
);

-- Create daily reconciliation table
CREATE TABLE public.daily_reconciliations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  reconciliation_date DATE NOT NULL UNIQUE,
  opening_meter_reading NUMERIC NOT NULL,
  closing_meter_reading NUMERIC NOT NULL,
  meter_litres_sold NUMERIC GENERATED ALWAYS AS (closing_meter_reading - opening_meter_reading) STORED,
  system_litres_dispensed NUMERIC NOT NULL DEFAULT 0,
  variance_litres NUMERIC,
  variance_percentage NUMERIC,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'flagged')),
  notes TEXT,
  reconciled_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Add photo storage columns to fuel_transactions for verification
ALTER TABLE public.fuel_transactions
ADD COLUMN IF NOT EXISTS disc_photo_url TEXT,
ADD COLUMN IF NOT EXISTS meter_before_photo_url TEXT,
ADD COLUMN IF NOT EXISTS meter_after_photo_url TEXT,
ADD COLUMN IF NOT EXISTS ocr_confidence_disc NUMERIC,
ADD COLUMN IF NOT EXISTS ocr_confidence_meter NUMERIC,
ADD COLUMN IF NOT EXISTS bulk_purchase_id UUID REFERENCES public.bulk_purchases(id),
ADD COLUMN IF NOT EXISTS cost_per_litre NUMERIC;

-- Enable RLS on new tables
ALTER TABLE public.bulk_purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fuel_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_reconciliations ENABLE ROW LEVEL SECURITY;

-- RLS policies for bulk_purchases
CREATE POLICY "Admins can manage all bulk purchases" 
ON public.bulk_purchases 
FOR ALL 
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Attendants can view bulk purchases" 
ON public.bulk_purchases 
FOR SELECT 
USING (has_role(auth.uid(), 'attendant'::app_role));

CREATE POLICY "Owners can view bulk purchases" 
ON public.bulk_purchases 
FOR SELECT 
USING (has_role(auth.uid(), 'owner'::app_role));

-- RLS policies for fuel_inventory
CREATE POLICY "Admins can manage inventory" 
ON public.fuel_inventory 
FOR ALL 
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Attendants can view inventory" 
ON public.fuel_inventory 
FOR SELECT 
USING (has_role(auth.uid(), 'attendant'::app_role));

CREATE POLICY "Owners can view inventory" 
ON public.fuel_inventory 
FOR SELECT 
USING (has_role(auth.uid(), 'owner'::app_role));

-- RLS policies for daily_reconciliations
CREATE POLICY "Admins can manage reconciliations" 
ON public.daily_reconciliations 
FOR ALL 
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Attendants can view reconciliations" 
ON public.daily_reconciliations 
FOR SELECT 
USING (has_role(auth.uid(), 'attendant'::app_role));

-- Create function to get current fuel cost using FIFO
CREATE OR REPLACE FUNCTION public.get_current_fuel_cost()
RETURNS NUMERIC
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_cost NUMERIC;
BEGIN
  SELECT price_per_litre INTO current_cost
  FROM public.bulk_purchases
  WHERE remaining_litres > 0
  ORDER BY purchase_date ASC
  LIMIT 1;
  
  RETURN COALESCE(current_cost, 0);
END;
$$;

-- Create function to consume fuel from batches (FIFO)
CREATE OR REPLACE FUNCTION public.consume_fuel_fifo(litres_to_consume NUMERIC)
RETURNS TABLE(batch_id UUID, litres_consumed NUMERIC, cost_per_litre NUMERIC)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  remaining NUMERIC := litres_to_consume;
  batch RECORD;
BEGIN
  FOR batch IN 
    SELECT id, remaining_litres, price_per_litre 
    FROM public.bulk_purchases 
    WHERE remaining_litres > 0 
    ORDER BY purchase_date ASC
  LOOP
    IF remaining <= 0 THEN
      EXIT;
    END IF;
    
    IF batch.remaining_litres >= remaining THEN
      -- This batch can fulfill the remaining requirement
      UPDATE public.bulk_purchases 
      SET remaining_litres = remaining_litres - remaining,
          updated_at = now()
      WHERE id = batch.id;
      
      batch_id := batch.id;
      litres_consumed := remaining;
      cost_per_litre := batch.price_per_litre;
      remaining := 0;
      
      RETURN NEXT;
    ELSE
      -- Use all of this batch and continue to next
      UPDATE public.bulk_purchases 
      SET remaining_litres = 0,
          updated_at = now()
      WHERE id = batch.id;
      
      batch_id := batch.id;
      litres_consumed := batch.remaining_litres;
      cost_per_litre := batch.price_per_litre;
      remaining := remaining - batch.remaining_litres;
      
      RETURN NEXT;
    END IF;
  END LOOP;
  
  RETURN;
END;
$$;

-- Create trigger to update fuel_inventory on bulk purchase
CREATE OR REPLACE FUNCTION public.update_inventory_on_purchase()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.fuel_inventory (id, current_stock_litres, updated_at)
  VALUES (gen_random_uuid(), NEW.total_litres, now())
  ON CONFLICT (id) DO UPDATE
  SET current_stock_litres = fuel_inventory.current_stock_litres + NEW.total_litres,
      updated_at = now();
  
  RETURN NEW;
END;
$$;

-- Create view for consumption analytics
CREATE OR REPLACE VIEW public.consumption_analytics AS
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

-- Insert initial inventory record
INSERT INTO public.fuel_inventory (current_stock_litres, notes)
VALUES (0, 'Initial inventory record');

-- Create triggers for updated_at columns
CREATE TRIGGER update_bulk_purchases_updated_at
BEFORE UPDATE ON public.bulk_purchases
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_fuel_inventory_updated_at
BEFORE UPDATE ON public.fuel_inventory
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();