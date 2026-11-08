import { requireAuth } from "@/lib/auth";
import { json } from "@/lib/http";
import { errorResponse } from "@/lib/errors";

export async function GET(request: Request) {
  try {
    const auth = await requireAuth();
    return json({ user: auth.user });
  } catch (error) {
    return errorResponse(error, request);
  }
}
