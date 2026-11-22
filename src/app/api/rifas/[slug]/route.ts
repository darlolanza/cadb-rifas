import { getRaffle } from "@/lib/data";
import { fail, ok } from "@/lib/http";
export const dynamic = "force-dynamic";
export async function GET(_request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const data = await getRaffle(slug);
  return data ? ok(data) : fail("Rifa no encontrada", 404);
}
