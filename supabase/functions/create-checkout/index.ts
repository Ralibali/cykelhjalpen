import { verifyBillingCustomer, newBillingCustomer } from "../_shared/stripe-customer.ts";
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No authorization header");

    const token = authHeader.replace("Bearer ", "");
    const { data, error: userError } = await supabaseClient.auth.getUser(token);
    if (userError) throw new Error(`Auth error: ${userError.message}`);

    const user = data.user;
    if (!user?.email) throw new Error("User not authenticated");

    const { priceId, mode } = await req.json();
    const expectedMode = priceId === "price_1TOcX1HzffTezY8204n36Q31" ? "subscription"
      : priceId === "price_1TOcX2HzffTezY82yzbAX5ZD" ? "payment" : null;
    if (!expectedMode || expectedMode !== mode) throw new Error("Ogiltig betalningsprodukt.");

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
    });

    const { data: supplier, error: lookupError } = await supabaseClient.from("supplier_profiles")
      .select("stripe_customer_id").eq("id", user.id).maybeSingle();
    if (lookupError) throw lookupError;
    if (!supplier) throw new Error("Byråprofil saknas.");
    let customerId: string;
    if (supplier.stripe_customer_id) {
      customerId = await verifyBillingCustomer(stripe, supplier.stripe_customer_id, user.id);
    } else {
      customerId = (await newBillingCustomer(stripe, user.id, user.email!)).id;
      const { error } = await supabaseClient.from("supplier_profiles")
        .update({ stripe_customer_id: customerId }).eq("id", user.id);
      if (error) throw error;
    }

    const origin = "https://updro.se";
    const checkoutMode = mode === "subscription" ? "subscription" : "payment";
    const billingReturnUrl = `${origin}/dashboard/supplier/fakturering`;

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      client_reference_id: user.id,
      line_items: [{ price: priceId, quantity: 1 }],
      mode: checkoutMode as any,
      success_url: `${billingReturnUrl}?success=true`,
      cancel_url: `${billingReturnUrl}?canceled=true`,
      metadata: { user_id: user.id },
    });

    return new Response(JSON.stringify({ url: session.url }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unknown error";
    console.error("[CREATE-CHECKOUT] Error:", msg);
    return new Response(JSON.stringify({ error: msg }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
