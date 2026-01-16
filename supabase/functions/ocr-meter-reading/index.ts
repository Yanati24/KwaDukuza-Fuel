import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { imageBase64, type } = await req.json();
    
    console.log("Received request - type:", type, "image length:", imageBase64?.length || 0);
    
    if (!imageBase64 || imageBase64.length < 100) {
      console.error("Invalid image data - too short or missing");
      return new Response(
        JSON.stringify({ error: "No valid image provided" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      console.error("LOVABLE_API_KEY is not configured");
      return new Response(
        JSON.stringify({ error: "AI service not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let systemPrompt = '';
    
    if (type === 'meter') {
      systemPrompt = `You are an OCR system specialized in reading fuel pump/bowser meter readings. 
         Extract the numeric meter reading from the image. 
         The reading is typically displayed on a digital or analog meter showing litres dispensed.
         Return ONLY the numeric value without any units or additional text.
         If you cannot read the meter clearly, return "UNREADABLE" with a confidence of 0.`;
    } else if (type === 'receipt') {
      systemPrompt = `You are an OCR system specialized in reading South African fuel receipts/slips.
         
         Extract the following information from the receipt:
         - Date: The transaction date (format as YYYY-MM-DD if possible)
         - Litres: The VOLUME of fuel purchased - this is typically a number between 10-100 for most vehicles. Look for labels like "LITRES", "L", "VOL", "VOLUME", "QTY". This is NOT the price.
         - Registration: The vehicle registration number if shown on the receipt
         - Total Amount: The total amount paid in Rands (R) - this is usually the largest number on the receipt, typically R500-R2000 for a full tank
         - Price Per Litre: The UNIT PRICE per litre - this is typically around R20-R30 in South Africa. Look for labels like "PRICE/L", "R/L", "UNIT PRICE", "PPL"
         
         IMPORTANT DISTINCTION:
         - Litres (volume) is typically 10-100 range (e.g., 45.32 litres)
         - Price per litre is typically R20-R30 range (e.g., R23.45/L)
         - Total amount is typically R500-R2500 range
         - Formula check: Litres × Price Per Litre ≈ Total Amount
         
         Look for common labels like "LITRES", "L", "VOL", "DATE", "REG", "TOTAL", "PRICE/L", "R/L", "PPL", etc.
         Return the extracted data accurately. If you cannot read any field clearly, indicate it as null.`;
    } else {
      systemPrompt = `You are an OCR system specialized in reading South African vehicle license discs (LICENCE DISC / LISENSIESKYF).
         
         Extract the following information from the disc image:
         - Veh. register no. / Vrt.registernr: This is the vehicle registration number (e.g., GFG503K)
         - Licence no. / Lisensienr: This is the disc/licence number (e.g., BF61VPZN)
         - Make: Vehicle manufacturer (e.g., AUDI, TOYOTA)
         - VIN: Vehicle Identification Number (if visible)
         
         The registration number (Vrt.registernr) is the primary identifier for looking up vehicles.
         Return the extracted data accurately. If you cannot read any field clearly, indicate it as "UNREADABLE".`;
    }

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: type === 'meter' 
                  ? "Please read the meter value from this fuel pump/bowser image and provide the numeric reading."
                  : type === 'receipt'
                  ? "Please extract the date, litres, registration number, total amount, and price per litre from this fuel receipt."
                  : "Please read the vehicle registration number and disc number from this license disc image."
              },
              {
                type: "image_url",
                image_url: {
                  url: imageBase64.startsWith('data:') ? imageBase64 : `data:image/jpeg;base64,${imageBase64}`
                }
              }
            ]
          }
        ],
        tools: [
          {
            type: "function",
            function: {
              name: type === 'meter' ? "extract_meter_reading" : type === 'receipt' ? "extract_receipt_info" : "extract_disc_info",
              description: type === 'meter' 
                ? "Extract meter reading value from the image"
                : type === 'receipt'
                ? "Extract fuel receipt information from the image"
                : "Extract vehicle disc information from the image",
              parameters: type === 'meter' ? {
                type: "object",
                properties: {
                  reading: { 
                    type: "string",
                    description: "The numeric meter reading value" 
                  },
                  confidence: { 
                    type: "number",
                    description: "Confidence score between 0 and 1" 
                  }
                },
                required: ["reading", "confidence"],
                additionalProperties: false
              } : type === 'receipt' ? {
                type: "object",
                properties: {
                  date: { 
                    type: "string",
                    description: "The transaction date (YYYY-MM-DD format preferred)" 
                  },
                  litres: { 
                    type: "number",
                    description: "The number of litres of fuel purchased" 
                  },
                  registration_number: { 
                    type: "string",
                    description: "The vehicle registration number if shown" 
                  },
                  total_amount: { 
                    type: "number",
                    description: "The total amount paid" 
                  },
                  price_per_litre: { 
                    type: "number",
                    description: "The price per litre" 
                  },
                  confidence: { 
                    type: "number",
                    description: "Confidence score between 0 and 1" 
                  }
                },
                required: ["confidence"],
                additionalProperties: false
              } : {
                type: "object",
                properties: {
                  registration_number: { 
                    type: "string",
                    description: "The vehicle registration number (Vrt.registernr)" 
                  },
                  disc_number: { 
                    type: "string",
                    description: "The licence/disc number (Lisensienr)" 
                  },
                  make: {
                    type: "string",
                    description: "The vehicle make/manufacturer"
                  },
                  vin: {
                    type: "string",
                    description: "The Vehicle Identification Number if visible"
                  },
                  confidence: { 
                    type: "number",
                    description: "Confidence score between 0 and 1" 
                  }
                },
                required: ["confidence"],
                anyOf: [
                  { required: ["registration_number"] },
                  { required: ["disc_number"] }
                ],
                additionalProperties: false
              }
            }
          }
        ],
        tool_choice: { 
          type: "function", 
          function: { name: type === 'meter' ? "extract_meter_reading" : type === 'receipt' ? "extract_receipt_info" : "extract_disc_info" } 
        }
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "AI credits exhausted. Please add credits." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      return new Response(
        JSON.stringify({ error: "AI service error" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const data = await response.json();
    console.log("AI response:", JSON.stringify(data));

    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (toolCall?.function?.arguments) {
      const result = JSON.parse(toolCall.function.arguments);
      return new Response(
        JSON.stringify({ success: true, ...result }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fallback to parsing content
    const content = data.choices?.[0]?.message?.content || "";
    return new Response(
      JSON.stringify({ 
        success: true, 
        reading: content.trim(),
        confidence: 0.5,
        raw: content 
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("OCR error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
