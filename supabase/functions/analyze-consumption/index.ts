import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1';

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { vehicle_id, analysis_type } = await req.json();
    
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch vehicle and transaction data
    const threeMonthsAgo = new Date();
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

    let query = supabase
      .from('fuel_transactions')
      .select(`
        *,
        vehicles (registration_number, disc_number, make, model, taxi_owners (owner_name))
      `)
      .gte('transaction_date', threeMonthsAgo.toISOString())
      .order('transaction_date', { ascending: true });

    if (vehicle_id) {
      query = query.eq('vehicle_id', vehicle_id);
    }

    const { data: transactions, error } = await query;

    if (error) {
      console.error("Database error:", error);
      return new Response(
        JSON.stringify({ error: "Failed to fetch transaction data" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!transactions || transactions.length === 0) {
      return new Response(
        JSON.stringify({ 
          success: true, 
          anomalies: [], 
          summary: "No transaction data available for analysis" 
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Calculate statistics per vehicle
    const vehicleStats: Record<string, {
      vehicle_id: string;
      registration: string;
      owner: string;
      transactions: number[];
      dates: string[];
      total_litres: number;
      transaction_count: number;
    }> = {};

    for (const t of transactions) {
      const vid = t.vehicle_id;
      if (!vehicleStats[vid]) {
        vehicleStats[vid] = {
          vehicle_id: vid,
          registration: t.vehicles?.registration_number || 'Unknown',
          owner: t.vehicles?.taxi_owners?.owner_name || 'Unknown',
          transactions: [],
          dates: [],
          total_litres: 0,
          transaction_count: 0
        };
      }
      vehicleStats[vid].transactions.push(Number(t.litres));
      vehicleStats[vid].dates.push(t.transaction_date);
      vehicleStats[vid].total_litres += Number(t.litres);
      vehicleStats[vid].transaction_count += 1;
    }

    // Detect anomalies using statistical methods
    const anomalies: any[] = [];

    for (const [vid, stats] of Object.entries(vehicleStats)) {
      const values = stats.transactions;
      if (values.length < 5) continue; // Need minimum data points

      // Calculate mean and standard deviation
      const mean = values.reduce((a, b) => a + b, 0) / values.length;
      const variance = values.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / values.length;
      const stdDev = Math.sqrt(variance);

      // Flag transactions more than 2 standard deviations from mean
      for (let i = 0; i < values.length; i++) {
        const zScore = stdDev > 0 ? (values[i] - mean) / stdDev : 0;
        
        if (Math.abs(zScore) > 2) {
          anomalies.push({
            type: zScore > 0 ? 'HIGH_CONSUMPTION' : 'LOW_CONSUMPTION',
            severity: Math.abs(zScore) > 3 ? 'critical' : 'warning',
            vehicle_id: vid,
            registration: stats.registration,
            owner: stats.owner,
            transaction_date: stats.dates[i],
            litres: values[i],
            expected_range: {
              min: Math.max(0, mean - 2 * stdDev).toFixed(2),
              max: (mean + 2 * stdDev).toFixed(2)
            },
            average: mean.toFixed(2),
            z_score: zScore.toFixed(2),
            message: zScore > 0 
              ? `Unusually high fuel consumption (${values[i]}L vs avg ${mean.toFixed(1)}L)`
              : `Unusually low fuel consumption (${values[i]}L vs avg ${mean.toFixed(1)}L)`
          });
        }
      }

      // Check for suspicious patterns - multiple fills in same day
      const dateGroups: Record<string, number[]> = {};
      for (let i = 0; i < stats.dates.length; i++) {
        const date = stats.dates[i].split('T')[0];
        if (!dateGroups[date]) dateGroups[date] = [];
        dateGroups[date].push(values[i]);
      }

      for (const [date, fills] of Object.entries(dateGroups)) {
        if (fills.length > 2) {
          const totalDayLitres = fills.reduce((a, b) => a + b, 0);
          anomalies.push({
            type: 'MULTIPLE_FILLS',
            severity: fills.length > 3 ? 'critical' : 'warning',
            vehicle_id: vid,
            registration: stats.registration,
            owner: stats.owner,
            transaction_date: date,
            fill_count: fills.length,
            total_litres: totalDayLitres,
            message: `${fills.length} fuel fills on same day totaling ${totalDayLitres.toFixed(1)}L - unusual pattern`
          });
        }

        // Flag if daily consumption exceeds reasonable taxi capacity (120L+)
        const totalDayLitres = fills.reduce((a, b) => a + b, 0);
        if (totalDayLitres > 120) {
          anomalies.push({
            type: 'EXCESSIVE_DAILY',
            severity: 'critical',
            vehicle_id: vid,
            registration: stats.registration,
            owner: stats.owner,
            transaction_date: date,
            total_litres: totalDayLitres,
            message: `Daily consumption of ${totalDayLitres.toFixed(1)}L exceeds typical taxi capacity`
          });
        }
      }
    }

    // Sort anomalies by severity and date
    anomalies.sort((a, b) => {
      if (a.severity !== b.severity) {
        return a.severity === 'critical' ? -1 : 1;
      }
      return new Date(b.transaction_date).getTime() - new Date(a.transaction_date).getTime();
    });

    // Generate summary using AI
    let aiSummary = "";
    if (anomalies.length > 0) {
      const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
      if (LOVABLE_API_KEY) {
        try {
          const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${LOVABLE_API_KEY}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model: "google/gemini-2.5-flash-lite",
              messages: [
                {
                  role: "system",
                  content: "You are a fuel management analyst. Summarize the anomalies detected in a concise, actionable way for fleet management."
                },
                {
                  role: "user",
                  content: `Analyze these fuel consumption anomalies and provide a brief summary with recommendations:\n${JSON.stringify(anomalies.slice(0, 10))}`
                }
              ]
            }),
          });

          if (aiResponse.ok) {
            const aiData = await aiResponse.json();
            aiSummary = aiData.choices?.[0]?.message?.content || "";
          }
        } catch (e) {
          console.error("AI summary error:", e);
        }
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        anomalies: anomalies.slice(0, 50), // Limit to 50 anomalies
        summary: aiSummary || `Found ${anomalies.length} potential anomalies across ${Object.keys(vehicleStats).length} vehicles`,
        vehicle_count: Object.keys(vehicleStats).length,
        transaction_count: transactions.length,
        analysis_period: {
          from: threeMonthsAgo.toISOString().split('T')[0],
          to: new Date().toISOString().split('T')[0]
        }
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Analysis error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
