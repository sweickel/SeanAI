"use client";
import { useState } from "react";
import { queryExperience } from "./actions/query";

export default function Page() {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setAnswer(await queryExperience(question));
    setLoading(false);
  }

  return (
    <main className="max-w-xl mx-auto p-8">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <textarea
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about my experience..."
          rows={3}
          className="w-full rounded border p-2"
        />
        <button type="submit" disabled={loading || !question}>
          {loading ? "Thinking..." : "Ask"}
        </button>
      </form>
      {answer && <p className="mt-6 whitespace-pre-wrap">{answer}</p>}
    </main>
  );
}
