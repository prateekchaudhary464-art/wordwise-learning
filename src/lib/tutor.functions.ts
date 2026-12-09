import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { mockTutorReply } from "./practice";

export const getTutorMode = createServerFn({ method: "GET" }).handler(async () => {
  return { live: Boolean(process.env["LOVABLE_API_KEY"]) };
});

type Input = { message: string; language: string; hints: { word: string; meaning: string }[] };

export const tutorReply = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: Input) => {
    if (!d || typeof d.message !== "string" || d.message.trim() === "") throw new Error("Message is required");
    return { message: d.message.slice(0, 1000), language: String(d.language), hints: (d.hints ?? []).slice(0, 20) };
  })
  .handler(async ({ data }) => {
    if (!process.env["LOVABLE_API_KEY"]) {
      return { live: false, reply: mockTutorReply(data.message, data.hints) };
    }
    try {
      const { streamResponse } = await import("@lovable.dev/ai-gateway");
      const stream = await streamResponse({
        model: "openai/gpt-6-astra",
        instructions: `You are a friendly ${data.language} tutor for beginners. The student writes a practice sentence. In 2-3 short sentences (in English), say if it is correct, gently fix mistakes, and praise use of these words: ${data.hints.map((h) => `${h.word} (${h.meaning})`).join(", ")}.`,
        input: data.message,
      });
      let text = "";
      for await (const ev of stream) {
        if (ev.type === "response.output_text.delta") text += ev.delta;
      }
      return { live: true, reply: text.trim() || mockTutorReply(data.message, data.hints) };
    } catch (e) {
      console.error("tutor error", e);
      return { live: false, reply: mockTutorReply(data.message, data.hints) };
    }
  });
