import { supabase } from "@/integrations/supabase/client";

export async function getLatestSession() {
  const { data, error } = await supabase
    .from("sessions")
    .select("id, language, started_at")
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}
