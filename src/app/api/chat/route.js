import { NextResponse } from "next/server";

export async function POST(request) {
  const apiKey = process.env.ANTHROPIC_API_KEY;

  if (!apiKey) {
    return NextResponse.json(
      { error: "ANTHROPIC_API_KEY is not configured. Add it to your .env.local or Vercel environment variables." },
      { status: 500 }
    );
  }

  try {
    const body = await request.json();
    const { systemPrompt, userMessage } = body;

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 1000,
        system: systemPrompt,
        messages: [{ role: "user", content: userMessage }],
      }),
    });

    if (!response.ok) {
      const err = await response.json();
      return NextResponse.json({ error: err.error?.message || "Anthropic API error" }, { status: response.status });
    }

    const data = await response.json();
    const text = data.content?.map((b) => b.text || "").join("") || "";
    return NextResponse.json({ text });
  } catch (err) {
    return NextResponse.json({ error: "Internal server error: " + err.message }, { status: 500 });
  }
}
