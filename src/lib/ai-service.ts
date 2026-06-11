// Unified AI request layer.
import { getAiKeys, resolveProvider, type Provider } from "@/lib/ai-keys-store";
import { supabase } from "@/integrations/client";

export type ChatRole = "user" | "assistant" | "system";
export type WireMessage = { role: ChatRole; content: string; image?: string };

export type StreamArgs = {
  messages: WireMessage[];
  pdfContext?: string;
  provider?: Provider;
  onDelta: (chunk: string) => void;
  signal?: AbortSignal;
};

// 1. Primary path: Supabase Edge Function (Proxy)
// 2. Fallback path: Direct API call (if user has their own keys and proxy fails)

export async function streamChat(args: StreamArgs): Promise<string> {
  const keys = getAiKeys();
  const provider = args.provider || resolveProvider(keys);
  const apiKey = provider === "openai" ? keys.openaiKey : provider === "gemini" ? keys.geminiKey : undefined;

  try {
    const formattedMessages = args.messages.map(m => {
      if (m.image) {
        if (provider === "openai") {
          return {
            role: m.role,
            content: [
              { type: "text", text: m.content || " " },
              { type: "image_url", image_url: { url: m.image } }
            ]
          };
        } else if (provider === "gemini") {
          const base64Data = m.image.split(",")[1];
          const mimeType = m.image.split(";")[0].split(":")[1] || "image/png";
          return {
            role: m.role,
            parts: [
              { text: m.content || " " },
              { inlineData: { mimeType, data: base64Data } }
            ]
          };
        }
      }
      return { role: m.role, content: m.content };
    });

    // Attempt primary path via Supabase Proxy
    const { data, error } = await supabase.functions.invoke("chat", {
      body: {
        provider,
        apiKey,
        messages: formattedMessages,
        pdfContext: args.pdfContext,
      },
      signal: args.signal,
    });

    if (error) throw error;
    
    if (typeof data === "string") {
      args.onDelta(data);
      return data;
    }
    return data?.text || "";

  } catch (err: any) {
    console.warn("AI Proxy failed, attempting direct connection fallback...", err);
    
    // FALLBACK: Direct API Call (Only if user has their own key)
    if (apiKey) {
      if (provider === "openai") return streamOpenAiDirect(args, apiKey);
      if (provider === "gemini") return streamGeminiDirect(args, apiKey);
    }
    
    throw new Error(err?.message || "AI request failed. Check your connection or API keys.");
  }
}

async function streamOpenAiDirect(args: StreamArgs, key: string): Promise<string> {
  const formattedMessages = args.messages.map(m => {
    if (m.image) {
      return {
        role: m.role,
        content: [
          { type: "text", text: m.content || " " },
          { type: "image_url", image_url: { url: m.image } }
        ]
      };
    }
    return { role: m.role, content: m.content };
  });

  const resp = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: "gpt-4o",
      messages: [
        ...(args.pdfContext ? [{ role: "system", content: `Context from PDF:\n${args.pdfContext}` }] : []),
        ...formattedMessages
      ],
      stream: true,
    }),
    signal: args.signal,
  });

  if (resp.status === 429) throw new Error("OpenAI Rate Limit reached. If you just created a new API key, you must add a payment method and $5 credit to your OpenAI billing dashboard to use the API.");
  if (resp.status === 401) throw new Error("Invalid OpenAI API Key. Please check it in Settings.");
  if (!resp.ok) throw new Error(`OpenAI Error (${resp.status})`);
  
  const reader = resp.body!.getReader();
  const decoder = new TextDecoder();
  let acc = "";
  let buffer = "";
  
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || ""; // Keep last incomplete line in buffer

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed === "data: [DONE]") continue;
      if (trimmed.startsWith("data: ")) {
        try {
          const data = JSON.parse(trimmed.slice(6));
          const delta = data.choices?.[0]?.delta?.content;
          if (delta) { acc += delta; args.onDelta(delta); }
        } catch {}
      }
    }
  }
  return acc;
}

async function streamGeminiDirect(args: StreamArgs, key: string): Promise<string> {
  const contents: any[] = [];
  for (const m of args.messages) {
    const role = m.role === "assistant" ? "model" : "user";
    const parts: any[] = [];
    if (m.content) parts.push({ text: m.content });
    if (m.image) {
      const base64Data = m.image.split(",")[1];
      const mimeType = m.image.split(";")[0].split(":")[1] || "image/png";
      parts.push({ inlineData: { mimeType, data: base64Data } });
    }
    if (parts.length === 0) parts.push({ text: " " });

    if (contents.length > 0 && contents[contents.length - 1].role === role) {
      // Group parts of same role
      contents[contents.length - 1].parts.push(...parts);
    } else {
      contents.push({ role, parts });
    }
  }

  const cleanKey = encodeURIComponent(key.trim());
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-pro:streamGenerateContent?key=${cleanKey}&alt=sse`;
  const resp = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents,
      systemInstruction: args.pdfContext ? { parts: [{ text: `PDF Context:\n${args.pdfContext}` }] } : undefined,
    }),
    signal: args.signal,
  });

  if (resp.status === 429) throw new Error("Gemini Rate Limit reached. Please wait a moment.");
  if (resp.status === 404) {
    throw new Error("Gemini connection error (404). This usually happens if your API key is invalid or formatted incorrectly. Please double-check your key.");
  }
  if (resp.status === 400) {
    const errorText = await resp.text();
    console.error("Gemini 400 Error:", errorText);
    throw new Error("Invalid Gemini API Key. Your key appears to be incorrect. Valid Gemini keys typically start with 'AIzaSy'. Please generate a correct key from Google AI Studio.");
  }
  if (!resp.ok) throw new Error(`Gemini Error (${resp.status})`);
  
  const reader = resp.body!.getReader();
  const decoder = new TextDecoder();
  let acc = "";
  let buffer = "";
  
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";
    
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed === "data: [DONE]") continue;
      if (trimmed.startsWith("data: ")) {
        try {
          const data = JSON.parse(trimmed.slice(6));
          const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) {
            acc += text;
            args.onDelta(text);
          }
        } catch {}
      }
    }
  }
  return acc;
}

export async function testConnection(provider: Provider, key: string): Promise<{ ok: boolean; error?: string }> {
  try {
    if (provider === "openai") {
      const r = await fetch("https://api.openai.com/v1/models", { headers: { Authorization: `Bearer ${key}` } });
      return { ok: r.ok, error: r.ok ? undefined : `Invalid key (${r.status})` };
    }
    if (provider === "gemini") {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${key}`);
      return { ok: r.ok, error: r.ok ? undefined : `Invalid key (${r.status})` };
    }
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: e?.message || "Connection failed" };
  }
}

// Non-streaming convenience.
export async function askOnce(args: Omit<StreamArgs, "onDelta">): Promise<string> {
  let out = "";
  await streamChat({ ...args, onDelta: (c) => { out += c; } });
  return out;
}
