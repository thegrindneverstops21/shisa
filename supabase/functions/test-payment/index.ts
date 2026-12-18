import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const authorization = request.headers.get("Authorization");
  if (!authorization) return jsonResponse({ error: "Authentication required" }, 401);

  let payload: { order_id?: unknown; outcome?: unknown };
  try {
    payload = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid request body" }, 400);
  }
  if (typeof payload.order_id !== "string" || !isOutcome(payload.outcome)) {
    return jsonResponse({ error: "Order and test outcome are required" }, 400);
  }

  const client = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authorization } } },
  );
  const { data: userResult, error: authError } = await client.auth.getUser();
  if (authError || !userResult.user) return jsonResponse({ error: "Invalid session" }, 401);

  const { data, error } = await client.rpc("complete_test_payment", {
    p_order_id: payload.order_id,
    p_succeeded: payload.outcome === "success",
  });
  if (error) return jsonResponse({ error: error.message }, 400);
  return jsonResponse({ payment_status: data }, 200);
});

function isOutcome(value: unknown): value is "success" | "failure" {
  return value === "success" || value === "failure";
}

function jsonResponse(body: Record<string, string>, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
