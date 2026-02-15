"use client";

import { FormEvent, useState } from "react";

type ChatMessage = {
  from: "user" | "bot";
  text: string;
  sources?: string[];
};

export function ChatShell() {
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  async function onAsk(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const current = question.trim();
    if (!current) return;

    setQuestion("");
    setMessages((prev) => [...prev, { from: "user", text: current }]);
    setLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: current })
      });

      const json = await response.json();
      if (!response.ok) throw new Error(json.error ?? "Chat request failed.");

      setMessages((prev) => [
        ...prev,
        { from: "bot", text: json.answer, sources: json.sources ?? [] }
      ]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        { from: "bot", text: error instanceof Error ? error.message : "Chat failed." }
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main>
      <section className="hero card">
        <div className="header">
          <div>
            <h1>PDEU Campus Assistant</h1>
            <p className="small">
              AI answers are generated from uploaded campus documents. Add more data to improve answers over time.
            </p>
          </div>
        </div>
      </section>

      <section className="card">
        <p className="small">
          Ask anything about PDEU: academics, notices, fees, hostels, exams, contacts.
        </p>

        <div className="messages">
          {messages.map((message, idx) => (
            <div key={idx} className={`msg ${message.from}`}>
              {message.text}
              {message.from === "bot" && message.sources && message.sources.length > 0 ? (
                <div className="sources">
                  Sources: {message.sources.join(", ")}
                </div>
              ) : null}
            </div>
          ))}
        </div>

        <form onSubmit={onAsk}>
          <textarea
            rows={3}
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="Ask your question"
          />
          <div style={{ marginTop: 10 }}>
            <button className="primary" type="submit" disabled={loading}>
              {loading ? "Thinking..." : "Ask"}
            </button>
          </div>
        </form>
      </section>

      <footer className="footer-note">Created by Amodh</footer>
    </main>
  );
}
