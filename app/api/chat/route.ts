import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateAnswer, learnFromChat, retrieveContextWithSources } from "@/lib/rag";

const chatSchema = z.object({
  question: z.string().min(1).max(2000)
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = chatSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Please enter a valid question." }, { status: 400 });
    }

    const { context, sources, queryEmbedding } = await retrieveContextWithSources(
      parsed.data.question,
      6
    );
    const answer = await generateAnswer(parsed.data.question, context);
    await learnFromChat(parsed.data.question, answer, queryEmbedding);

    return NextResponse.json({ answer, sources });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Chat failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
