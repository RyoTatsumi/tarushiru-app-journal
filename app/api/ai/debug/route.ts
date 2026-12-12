import { NextResponse } from 'next/server';
import { getAnthropicClient, MODEL_DEEP, MODEL_FAST } from '@/lib/anthropic';

export async function GET() {
  const diagnostics: Record<string, unknown> = {
    MODEL_DEEP,
    MODEL_FAST,
    hasTarushiruKey: !!process.env.TARUSHIRU_ANTHROPIC_KEY,
    hasAnthropicKey: !!process.env.ANTHROPIC_API_KEY,
    keyPrefix: (process.env.TARUSHIRU_ANTHROPIC_KEY || process.env.ANTHROPIC_API_KEY || '').slice(0, 10),
  };

  try {
    const client = getAnthropicClient();
    const result = await client.messages.create({
      model: MODEL_DEEP,
      max_tokens: 20,
      messages: [{ role: 'user', content: 'reply OK' }],
    });
    diagnostics.testResult = 'success';
    diagnostics.response = result.content[0].type === 'text' ? result.content[0].text : '';
  } catch (error: unknown) {
    const e = error as { status?: number; message?: string; error?: { message?: string; type?: string } };
    diagnostics.testResult = 'failed';
    diagnostics.errorStatus = e.status;
    diagnostics.errorMessage = e.message || e.error?.message;
    diagnostics.errorType = e.error?.type;
  }

  return NextResponse.json(diagnostics);
}
