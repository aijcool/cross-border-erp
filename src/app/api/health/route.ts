import { json } from "@/lib/http";

export function GET() {
  return json({ status: "ok", timestamp: new Date().toISOString() });
}
