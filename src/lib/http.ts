import { NextResponse } from "next/server";
import type { ZodType } from "zod";

export function json(data: unknown, status = 200): NextResponse {
  return NextResponse.json({ data }, { status });
}

export async function body<T>(request: Request, schema: ZodType<T>): Promise<T> {
  let value: unknown;
  try {
    value = await request.json();
  } catch {
    value = null;
  }
  return schema.parse(value);
}

export function positiveId(value: string): string {
  return schemaId.parse(value);
}

import { z } from "zod";
const schemaId = z.string().uuid();
