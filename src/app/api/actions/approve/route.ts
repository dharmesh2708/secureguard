import { NextResponse } from "next/server";
import { z } from "zod";
import {
  appendAuditEntry,
  getRegisteredAction,
  updateRegisteredActionStatus,
} from "@/lib/audit/store";

export const runtime = "nodejs";

const ApproveSchema = z.object({
  investigationId: z.string().min(1),
  actionId: z.string().min(1),
  decision: z.enum(["approved", "dismissed"]),
  actionTitle: z.string().optional(),
  actionType: z.string().optional(),
  subject: z.string().optional(),
  body: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    const rawBody = await request.json();
    const parsed = ApproveSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid approval payload", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { investigationId, actionId, decision, actionTitle, actionType, subject, body } =
      parsed.data;

    const existing = getRegisteredAction(actionId);
    const updated = updateRegisteredActionStatus(actionId, decision);

    const resolvedType = updated?.type ?? actionType ?? "defense_action";
    const resolvedTitle = updated?.title ?? actionTitle ?? actionId;

    let dispatchedViaWebhook = false;
    const webhookUrl = process.env.FAMILY_GUARDIAN_WEBHOOK_URL?.trim();
    if (decision === "approved" && resolvedType === "family_guardian_alert" && webhookUrl) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4000);
        const res = await fetch(webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            text: `${updated?.subject ?? subject ?? "SecureGuard Urgent Alert"}\n\n${updated?.body ?? body ?? ""}`,
            investigationId,
            actionId,
          }),
        });
        clearTimeout(timer);
        dispatchedViaWebhook = res.ok;
      } catch {
        dispatchedViaWebhook = false;
      }
    }

    const auditEntry = await appendAuditEntry({
      eventType: decision === "approved" ? "action_approved" : "action_dismissed",
      investigationId: existing?.investigationId ?? investigationId,
      summary: `User ${decision} "${resolvedTitle}" (${resolvedType})${dispatchedViaWebhook ? " — dispatched via Family Guardian webhook" : ""}.`,
      metadata: {
        actionId,
        actionType: resolvedType,
        dispatchedViaWebhook,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        actionId,
        status: decision,
        dispatchedViaWebhook,
        auditEntryId: auditEntry.id,
        timestamp: auditEntry.timestamp,
      },
      { status: 200 }
    );
  } catch (err) {
    console.error("[/api/actions/approve] Error:", err instanceof Error ? err.message : "unknown");
    return NextResponse.json(
      { error: "Failed to process action approval." },
      { status: 500 }
    );
  }
}
