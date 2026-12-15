import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const { message } = await request.json();

    if (!message || typeof message !== "string") {
      return NextResponse.json(
        { error: "Message is required" },
        { status: 400 }
      );
    }

    const response = await fetch("http://127.0.0.1:11434/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "llama3.2",
        messages: [
          {
            role: "system",
            content:
              "You are Dicto Copy, a friendly study assistant. Explain technical topics in simple Hinglish using Roman Hindi and English technical terms. Give clear examples.",
          },
          { role: "user", content: message },
        ],
        stream: false,
      }),
    });

    if (!response.ok) {
      throw new Error("Ollama request failed");
    }

    const data = await response.json();

    return NextResponse.json({
      reply: data.message?.content ?? "No response received.",
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "AI connection failed. Check whether Ollama is running." },
      { status: 500 }
    );
  }
}
