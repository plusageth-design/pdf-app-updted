import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { url, name, userId } = await req.json()

    if (!url) {
      throw new Error("Missing URL parameter")
    }

    // 1. Fetch the external PDF
    console.log(`Fetching PDF from: ${url}`)
    const pdfResponse = await fetch(url, {
      headers: {
        // Spoof user-agent to bypass basic bot protections
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
      }
    })

    if (!pdfResponse.ok) {
      throw new Error(`Failed to fetch external PDF. Status: ${pdfResponse.status}`)
    }

    const pdfBlob = await pdfResponse.blob()

    // 2. Initialize Supabase Admin Client
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // 3. Upload to our own private/public pdfs bucket
    const fileExt = url.split('.').pop()?.split('?')[0] || 'pdf'
    const fileName = name || `document_${Date.now()}`
    const filePath = `${userId}/${crypto.randomUUID()}.${fileExt}`

    const { data: uploadData, error: uploadError } = await supabaseClient
      .storage
      .from('pdfs')
      .upload(filePath, pdfBlob, {
        contentType: 'application/pdf',
        upsert: false
      })

    if (uploadError) {
      throw uploadError
    }

    // 4. Get the URL of the uploaded file in our bucket
    const { data: { publicUrl } } = supabaseClient
      .storage
      .from('pdfs')
      .getPublicUrl(filePath)

    return new Response(
      JSON.stringify({ 
        success: true, 
        originalUrl: url,
        fileUrl: publicUrl,
        filePath: filePath,
        size: pdfBlob.size
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    console.error("Function error:", error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
    )
  }
})
