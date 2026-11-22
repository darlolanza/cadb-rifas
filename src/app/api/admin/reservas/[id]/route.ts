import { guard, fail, ok } from "@/lib/http";
import { adminDb } from "@/lib/neon-db";
import { currentAdmin } from "@/lib/auth";
import { demoMode } from "@/lib/format";
import { z } from "zod";
import { sendConfirmation } from "@/lib/email";
const schema = z.object({ action: z.enum(["confirm", "reject"]), payment_reference: z.string().max(120).default(""), verified: z.boolean().default(false) });
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (demoMode() || !(await guard())) return fail("No autorizado", 401);
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("Datos inválidos");
  if (parsed.data.action === "confirm" && (!parsed.data.verified || parsed.data.payment_reference.trim().length < 4)) {
    return fail("Tenés que comprobar la acreditación bancaria e ingresar una referencia");
  }
  const user = await currentAdmin();
  if (!user) return fail("No autorizado", 401);
  const { error } = await adminDb().rpc("review_reservation", {
    p_reservation_id: id,
    p_action: parsed.data.action,
    p_payment_reference: parsed.data.payment_reference,
    p_actor: user.id
  });
  if (error) return fail(error.message, 409);
  if (parsed.data.action === "confirm") {
    const mail = await sendConfirmation(id);
    return ok({ success: true, email_sent: mail.sent, email_note: mail.reason });
  }
  return ok({ success: true });
}
