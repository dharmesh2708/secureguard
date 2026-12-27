import { NextResponse } from "next/server";
import { z } from "zod";
import { runInvestigation } from "@/lib/gemini/orchestrator";

export const runtime = "nodejs";

const ALLOWED_IMAGE_MIMES = new Set(["image/png", "image/jpeg", "image/webp"]);
const ALLOWED_AUDIO_MIMES = new Set([
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/mp4",
  "audio/m4a",
  "audio/ogg",
  "audio/webm",
]);

const InvestigateSchema = z.object({
  inputKind: z.enum(["text", "image", "audio"]).default("text"),
  text: z.string().max(10_000, "Message text exceeds 10,000 character limit.").optional(),
  mediaBase64: z.string().optional(),
  mimeType: z.string().optional(),
  familyModeEnabled: z.boolean().default(true),
  familyContactName: z.string().max(80).optional(),
  alreadyInteracted: z.boolean().default(false),
});

export async function POST(request: Request) {
  try {
    const rawBody = await request.json();
    const parsed = InvestigateSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid request payload",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    if (!data.text?.trim() && !data.mediaBase64) {
      return NextResponse.json(
        { error: "Please provide message text, a screenshot, or an audio clip to investigate." },
        { status: 400 }
      );
    }

    if (data.mediaBase64) {
      const approxBytes = Math.floor((data.mediaBase64.length * 3) / 4);
      const mime = data.mimeType ?? "";
      if (data.inputKind === "image") {
        if (!ALLOWED_IMAGE_MIMES.has(mime)) {
          return NextResponse.json(
            { error: "Unsupported image format. Please upload PNG, JPEG, or WEBP." },
            { status: 400 }
          );
        }
        if (approxBytes > 5 * 1024 * 1024) {
          return NextResponse.json(
            { error: "Image exceeds the 5 MB size limit." },
            { status: 400 }
          );
        }
      } else if (data.inputKind === "audio") {
        if (!ALLOWED_AUDIO_MIMES.has(mime)) {
          return NextResponse.json(
            { error: "Unsupported audio format. Please upload MP3, WAV, M4A, OGG, or WEBM." },
            { status: 400 }
          );
        }
        if (approxBytes > 10 * 1024 * 1024) {
          return NextResponse.json(
            { error: "Audio exceeds the 10 MB size limit." },
            { status: 400 }
          );
        }
      }
    }

    const result = await runInvestigation(data);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    console.error("[/api/investigate] Unexpected error:", err instanceof Error ? err.message : "unknown");
    return NextResponse.json(
      { error: "Investigation failed unexpectedly. Please try again." },
      { status: 500 }
    );
  }
}
