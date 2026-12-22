// Supabase Edge Function: imagekit-auth
// Generates a secure upload signature for ImageKit using IMAGEKIT_PRIVATE_KEY.
// Deploy with:
//   supabase secrets set IMAGEKIT_PRIVATE_KEY=your_private_key
//   supabase functions deploy imagekit-auth

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS"
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing Authorization header" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user || user.email !== "him_1319@promptvault.local") {
      return new Response(JSON.stringify({ error: "Unauthorized admin" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    const privateKey = Deno.env.get("IMAGEKIT_PRIVATE_KEY");
    if (!privateKey) {
      return new Response(JSON.stringify({ error: "IMAGEKIT_PRIVATE_KEY secret not set" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    let body: { action?: string; fileId?: string; imageUrl?: string } = {};
    try {
      const text = await req.text();
      if (text) body = JSON.parse(text);
    } catch {
      body = {};
    }

    if (body.action === "delete") {
      const basicAuth = btoa(`${privateKey}:`);
      let targetFileId = body.fileId;

      if (!targetFileId && body.imageUrl) {
        try {
          const parsed = new URL(body.imageUrl);
          const fileName = parsed.pathname.split("/").pop();
          if (fileName) {
            const searchRes = await fetch(
              `https://api.imagekit.io/v1/files?name=${encodeURIComponent(fileName)}`,
              { headers: { Authorization: `Basic ${basicAuth}` } }
            );
            if (searchRes.ok) {
              const files = await searchRes.json();
              if (Array.isArray(files) && files.length > 0) {
                targetFileId = files[0].fileId;
              }
            }
          }
        } catch {
          // ignore URL parse error
        }
      }

      if (!targetFileId) {
        return new Response(JSON.stringify({ error: "No fileId or matching ImageKit file found" }), {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      const ikRes = await fetch(
        `https://api.imagekit.io/v1/files/${encodeURIComponent(targetFileId)}`,
        {
          method: "DELETE",
          headers: { Authorization: `Basic ${basicAuth}` }
        }
      );

      if (!ikRes.ok && ikRes.status !== 404) {
        const errText = await ikRes.text();
        return new Response(JSON.stringify({ error: errText || "ImageKit delete failed" }), {
          status: ikRes.status,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      return new Response(JSON.stringify({ deleted: true, fileId: targetFileId }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    const token = crypto.randomUUID();
    const expire = Math.floor(Date.now() / 1000) + 1800; // 30 minutes
    const message = token + expire;

    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(privateKey),
      { name: "HMAC", hash: "SHA-1" },
      false,
      ["sign"]
    );
    const sigBuffer = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
    const signature = Array.from(new Uint8Array(sigBuffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");

    return new Response(JSON.stringify({ token, expire, signature }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
  }
});
