import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const { action, code, data } = await req.json();
    const expected = Deno.env.get("ADMIN_ACCESS_CODE");
    if (!expected || typeof code !== "string" || code !== expected) return Response.json({ error: "رمز الدخول غير صحيح" }, { status: 401, headers: cors });
    if (action === "verify") return Response.json({ ok: true }, { headers: cors });
    if (action !== "save" || !data || typeof data !== "object") return Response.json({ error: "طلب غير صالح" }, { status: 400, headers: cors });
    const url = Deno.env.get("SUPABASE_URL")!;
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const db = createClient(url, key);
    const { error } = await db.from("league_state").upsert({ id: 1, data, updated_at: new Date().toISOString() });
    if (error) throw error;
    return Response.json({ ok: true }, { headers: cors });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "حدث خطأ" }, { status: 500, headers: cors });
  }
});
