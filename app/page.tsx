"use client";

import { useRef, useState } from "react";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
  sources?: {
    title: string;
    url: string;
  }[];
};
export default function Home() {
  const [message, setMessage] = useState("");
  const [mode, setMode] = useState<"simple" | "technical">("simple");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [fileName, setFileName] = useState("");
  const [pdfText, setPdfText] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  async function uploadPDF(file?: File) {
    if (!file) return;

    setUploading(true);
    setError("");
    setPdfText("");
    setFileName("");

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/pdf", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) throw new Error(data.error || "PDF upload failed.");
      if (!data.text?.trim()) {
        throw new Error("PDF mein readable text nahi mila.");
      }

      setPdfText(data.text);
      setFileName(file.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : "PDF upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function sendMessage() {
    const text = message.trim();
    if (!text || loading) return;

    const conversationMessages = [
      ...messages,
      { role: "user" as const, content: text },
    ].slice(-12);

    setMessages(conversationMessages);
    setMessage("");
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: conversationMessages,
          pdfText,
          mode,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "AI connection failed.");
      }

      setMessages((prev) => [
  ...prev,
  {
    role: "assistant",
    content: data.reply,
    sources: data.sources || [],
  },
]);
    } catch (err) {
      setMessages((prev) => prev.slice(0, -1));
      setMessage(text);
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#090d18] text-white flex">
      <aside className="hidden md:flex w-64 border-r border-white/10 p-5 flex-col">
        <h1 className="text-2xl font-bold text-cyan-400">DICTO COPY</h1>
        <p className="text-xs text-gray-500 mt-1">Your Personal AI Teacher</p>
        <button
          onClick={() => {
            setMessages([]);
            setPdfText("");
            setFileName("");
            setMessage("");
            setError("");
            if (fileRef.current) fileRef.current.value = "";
          }}
          className="mt-10 p-3 rounded-xl bg-cyan-500/10 text-cyan-300 text-left"
        >
          + New Conversation
        </button>
        <p className="mt-10 text-xs text-gray-500 uppercase">Study tools</p>
        {["PDF Library", "Lecture Assistant", "My Notes"].map((item) => (
          <div key={item} className="p-3 text-gray-300 text-sm">◈ {item}</div>
        ))}
        <div className="mt-auto text-xs text-gray-500">DICTO COPY · Study smarter</div>
      </aside>

      <section className="flex-1 flex flex-col min-h-screen">
        <header className="h-16 border-b border-white/10 flex items-center justify-between px-6">
          <div>
            <h2 className="font-semibold">AI Study Teacher</h2>
            <p className="text-xs text-gray-500">Personal learning space</p>
          </div>
          <span className="text-xs text-green-400">● Local AI</span>
        </header>

        <div className="flex-1 overflow-y-auto p-5 md:p-10">
          <div className="max-w-3xl mx-auto">
            {messages.length === 0 ? (
              <div className="text-center mt-16 md:mt-24">
                <div className="text-6xl mb-6">🎓</div>
                <h2 className="text-3xl md:text-4xl font-bold">Hello, Student!</h2>
                <p className="text-gray-400 mt-3">What would you like to learn today?</p>
                <div className="grid sm:grid-cols-2 gap-4 mt-12 text-left">
                  {[
                    ["📄", "Understand a PDF", "Upload your study material"],
                    ["🎙️", "Lecture Assistant", "Learn from your lectures"],
                    ["💬", "Ask a Question", "Clear your doubts"],
                    ["📝", "Create Notes", "Prepare revision notes"],
                  ].map(([icon, title, desc]) => (
                    <div key={title} className="border border-white/10 bg-white/[0.03] rounded-2xl p-5">
                      <div className="text-2xl">{icon}</div>
                      <h3 className="font-semibold mt-3">{title}</h3>
                      <p className="text-sm text-gray-500 mt-1">{desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                
{messages.map((msg, i) => (
  <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
    <div className="max-w-[90%]">
      <div className={`rounded-2xl p-4 whitespace-pre-wrap ${
        msg.role === "user"
          ? "bg-cyan-500/15 border border-cyan-500/20"
          : "bg-white/[0.06] border border-white/10"
      }`}>
        {msg.content}
      </div>

      {msg.role === "assistant" && !!msg.sources?.length && (
        <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
          <p className="mb-2 text-xs font-semibold text-gray-400">
            Wikipedia References (not independently verified)
          </p>
          <ul className="space-y-2">
            {msg.sources.map((source, sourceIndex) => (
              <li key={`${source.url}-${sourceIndex}`}>
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-cyan-300 underline hover:text-cyan-200"
                >
                  {source.title}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  </div>
))}
                {loading && <p className="text-sm text-cyan-300">AI is thinking...</p>}
              </div>
            )}
            {error && <p className="mt-5 text-sm text-red-400">{error}</p>}
          </div>
        </div>

        <div className="p-4 md:p-6 border-t border-white/10">
          <div className="max-w-3xl mx-auto">
            {fileName && (
              <div className="text-sm text-cyan-300 mb-3">
                📄 PDF loaded: {fileName}
              </div>
            )}
            <div className="rounded-2xl border border-white/15 bg-[#111827] p-3">
              <div className="flex gap-2 px-2 pb-3">
                <button
                  type="button"
                  onClick={() => setMode("simple")}
                  className={`rounded-lg px-3 py-2 text-xs border ${mode === "simple" ? "bg-cyan-500/20 border-cyan-400 text-cyan-200" : "border-white/10 text-gray-400"}`}
                >
                  Simple Explanation
                </button>
                <button
                  type="button"
                  onClick={() => setMode("technical")}
                  className={`rounded-lg px-3 py-2 text-xs border ${mode === "technical" ? "bg-cyan-500/20 border-cyan-400 text-cyan-200" : "border-white/10 text-gray-400"}`}
                >
                  Technical Explanation
                </button>
              </div>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage();
                  }
                }}
                placeholder="Ask your AI teacher anything..."
                className="w-full bg-transparent outline-none resize-none p-2 text-sm min-h-14"
              />
              <div className="flex items-center justify-between">
                <div className="flex gap-2">
                  <button
                    onClick={() => fileRef.current?.click()}
                    disabled={uploading}
                    className="text-sm text-gray-300 border border-white/10 rounded-xl px-3 py-2"
                  >
                    {uploading ? "Reading PDF..." : "+ Upload PDF"}
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".pdf,application/pdf"
                    className="hidden"
                    onChange={(e) => uploadPDF(e.target.files?.[0])}
                  />
                </div>
                <button
                  onClick={sendMessage}
                  disabled={!message.trim() || loading}
                  className="bg-cyan-500 text-black font-semibold rounded-xl px-5 py-2 disabled:opacity-40"
                >
                  {loading ? "Thinking..." : "Send ↑"}
                </button>
              </div>
            </div>
            <p className="text-center text-xs text-gray-600 mt-3">
              Powered by Ollama · Llama 3.2
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
