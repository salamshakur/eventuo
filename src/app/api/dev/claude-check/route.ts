// Development-only check that ANTHROPIC_API_KEY works.
//   GET http://localhost:3000/api/dev/claude-check
// Sends Claude one tiny message and reports what came back. It is outside
// /api/admin so it needs no login in Postman, and answers 404 in production.
import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";

const MODEL = process.env.CLAUDE_MODEL || "claude-opus-5-5";

export const dynamic = "force-dynamic";

export async function GET() {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) {
    return NextResponse.json(
      { ok: false, problem: "ANTHROPIC_API_KEY is not set. Add it to .env and restart the dev server." },
      { status: 500 }
    );
  }

  // Enough of the key to tell which one is loaded, never the secret part.
  const keyInfo = { startsWith: key.slice(0, 13), length: key.length };
  const started = Date.now();

  try {
    const message = await new Anthropic().messages.create({
      model: MODEL,
      max_tokens: 1024,
      output_config: { effort: "low" },
      messages: [{ role: "user", content: "Reply with the single word: pong" }],
    });
    const reply = message.content.flatMap((block) => (block.type === "text" ? [block.text] : [])).join("");

    return NextResponse.json({
      ok: true,
      reply,
      model: message.model,
      ms: Date.now() - started,
      usage: { inputTokens: message.usage.input_tokens, outputTokens: message.usage.output_tokens },
      key: keyInfo,
    });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) {
      return NextResponse.json(
        { ok: false, problem: "Claude rejected the key.", detail: error.message, requestId: error.requestID, key: keyInfo },
        { status: 401 }
      );
    }
    if (error instanceof Anthropic.APIError) {
      return NextResponse.json(
        {
          ok: false,
          problem: "The key was accepted but the request failed.",
          status: error.status,
          detail: error.message,
          requestId: error.requestID,
          key: keyInfo,
        },
        { status: 502 }
      );
    }
    return NextResponse.json(
      { ok: false, problem: "Could not reach the Claude API.", detail: error instanceof Error ? error.message : String(error) },
      { status: 502 }
    );
  }
}
