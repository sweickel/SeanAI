"use server";
import { searchChunks } from "@/lib/retrieval/search";
import OpenAI from "openai";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export async function queryExperience(question: string): Promise<string> {
  const results = await searchChunks(question, 5);
  const context = results.map((r) => r.content).join("\n\n");

  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content: `Answer questions about Sean's professional experience using only the context below. Be concise.\n\n${context}`,
      },
      { role: "user", content: question },
    ],
  });

  return completion.choices[0].message.content ?? "";
}
