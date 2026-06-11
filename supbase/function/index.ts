// Streams chat completions for Inkwell.
// Provider routing:
//   - "openai"  → https://api.openai.com (uses user-supplied apiKey)
//   - "gemini"  → OpenAI-compatible Generative Language endpoint (user-supplied apiKey)
//   - "lovable" → https://ai.gateway.lovable.dev (LOVABLE_API_KEY, no setup needed)
//
// Body: { provider?, apiKey?, model?, messages: {role, content}[], pdfContext?: string }
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

type Provider = "lovable" | "openai" | "gemini";

function endpointFor(provider: Provider): string {
  if (provider === "openai") return "https://api.openai.com/v1/chat/completions";
  if (provider === "gemini") return "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
  return "https://ai.gateway.lovable.dev/v1/chat/completions";
}

function defaultModel(provider: Provider): string {
  if (provider === "openai") return "gpt-4o-mini";
  if (provider === "gemini") return "gemini-2.5-flash";
  return "google/gemini-3-flash-preview";
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const body = await req.json();
    const provider: Provider = (body.provider as Provider) || "lovable";
    const userKey: string | undefined = body.apiKey?.trim() || undefined;
    const messages = body.messages || [];
    const pdfContext: string | undefined = body.pdfContext;
    const model: string = body.model || defaultModel(provider);

    let bearer: string | undefined;
    if (provider === "lovable") {
      bearer = Deno.env.get("LOVABLE_API_KEY") || undefined;
      if (!bearer) {
        return new Response(JSON.stringify({ error: "LOVABLE_API_KEY is not configured" }), {
          status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    } else {
      if (!userKey) {
        return new Response(JSON.stringify({ error: `Missing API key for ${provider}. Add it in Settings → AI.` }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      bearer = userKey;
    }

    const systemParts = [
      "You are Inkwell AI, a helpful assistant embedded in a PDF annotation app.",
      "Answer in clean Markdown. Be concise. Use bullet points for lists.",
    ];
    if (typeof pdfContext === "string" && pdfContext.trim().length > 0) {
      const trimmed = pdfContext.slice(0, 60_000);
      systemParts.push(
        "The user has attached PDF text below. Ground answers in it whenever relevant. If the answer is not in the document, say so.",
        "----- PDF CONTEXT START -----",
        trimmed,
        "----- PDF CONTEXT END -----",
      );
    }

    const upstream = await fetch(endpointFor(provider), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${bearer}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: [{ role: "system", content: systemParts.join("\n\n") }, ...messages],
        stream: true,
      }),
    });

    if (!upstream.ok) {
      let errText = "";
      try { errText = await upstream.text(); } catch {}
      console.error(`[chat] ${provider} upstream ${upstream.status}`, errText.slice(0, 500));
      if (upstream.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit reached. Please try again in a moment." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (upstream.status === 402) {
        return new Response(JSON.stringify({ error: "AI credits exhausted." }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (upstream.status === 401 || upstream.status === 403) {
        return new Response(JSON.stringify({ error: "Invalid API key for " + provider }), {
          status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ error: `AI provider error (${upstream.status})` }), {
        status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(upstream.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (e) {
    console.error("[chat] error", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
