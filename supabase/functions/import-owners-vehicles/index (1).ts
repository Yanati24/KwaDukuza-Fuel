import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface VehicleData {
  registration: string;
}

interface OwnerData {
  name: string;
  vehicles: VehicleData[];
}

interface ImportPayload {
  owners: OwnerData[];
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { owners } = await req.json() as ImportPayload;

    console.log(`Starting import of ${owners.length} owners`);

    let ownersCreated = 0;
    let vehiclesCreated = 0;
    let errors: string[] = [];

    for (const ownerData of owners) {
      // Skip if owner name is empty or unknown
      if (!ownerData.name || ownerData.name.trim() === '' || ownerData.name.toUpperCase() === 'UNKNOWN') {
        console.log(`Skipping owner with invalid name: ${ownerData.name}`);
        continue;
      }

      // Check if owner already exists
      const { data: existingOwner } = await supabase
        .from('taxi_owners')
        .select('id')
        .eq('owner_name', ownerData.name.trim())
        .maybeSingle();

      let ownerId: string;

      if (existingOwner) {
        ownerId = existingOwner.id;
        console.log(`Owner "${ownerData.name}" already exists, using existing ID`);
      } else {
        // Create owner without user_id (they can be linked later when they register)
        const { data: newOwner, error: ownerError } = await supabase
          .from('taxi_owners')
          .insert({
            owner_name: ownerData.name.trim(),
          })
          .select('id')
          .single();

        if (ownerError) {
          console.error(`Error creating owner ${ownerData.name}:`, ownerError);
          errors.push(`Failed to create owner: ${ownerData.name} - ${ownerError.message}`);
          continue;
        }

        ownerId = newOwner.id;
        ownersCreated++;
        console.log(`Created owner: ${ownerData.name}`);
      }

      // Create vehicles for this owner
      for (const vehicle of ownerData.vehicles) {
        const registration = vehicle.registration.trim().toUpperCase();
        
        // Skip invalid registrations
        if (!registration || registration === 'UNKNOWN' || registration === '') {
          continue;
        }

        // Check if vehicle already exists
        const { data: existingVehicle } = await supabase
          .from('vehicles')
          .select('id')
          .eq('registration_number', registration)
          .maybeSingle();

        if (existingVehicle) {
          console.log(`Vehicle ${registration} already exists, skipping`);
          continue;
        }

        // Create vehicle
        const { error: vehicleError } = await supabase
          .from('vehicles')
          .insert({
            registration_number: registration,
            disc_number: registration, // Use registration as disc number
            owner_id: ownerId,
            is_active: true,
          });

        if (vehicleError) {
          console.error(`Error creating vehicle ${registration}:`, vehicleError);
          errors.push(`Failed to create vehicle: ${registration} - ${vehicleError.message}`);
          continue;
        }

        vehiclesCreated++;
        console.log(`Created vehicle: ${registration} for owner: ${ownerData.name}`);
      }
    }

    const result = {
      success: true,
      ownersCreated,
      vehiclesCreated,
      errors: errors.length > 0 ? errors : undefined,
    };

    console.log('Import complete:', result);

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Import error:', error);
    return new Response(JSON.stringify({ success: false, error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
