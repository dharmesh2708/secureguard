import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import type { AuditEntry, DefenseActionPacket } from "@/types/agent";

const DATA_DIR = path.join(process.cwd(), ".data");
const AUDIT_FILE = path.join(DATA_DIR, "audit-log.json");

// In-memory cache + best-effort JSON file persistence (graceful on read-only serverless FS)
let memoryAuditLog: AuditEntry[] = [];
const actionStore = new Map<string, { investigationId: string; packet: DefenseActionPacket }>();

async function ensureLoaded(): Promise<void> {
  if (memoryAuditLog.length > 0) return;
  try {
    const raw = await fs.readFile(AUDIT_FILE, "utf-8");
    const parsed = JSON.parse(raw) as AuditEntry[];
    if (Array.isArray(parsed)) {
      memoryAuditLog = parsed.slice(0, 100);
    }
  } catch {
    // First run or ephemeral filesystem
  }
}

async function persist(): Promise<void> {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(AUDIT_FILE, JSON.stringify(memoryAuditLog.slice(0, 100), null, 2), "utf-8");
  } catch {
    // Ignore write errors on read-only serverless filesystems; memory store remains active
  }
}

export async function appendAuditEntry(
  entry: Omit<AuditEntry, "id" | "timestamp">
): Promise<AuditEntry> {
  await ensureLoaded();
  const full: AuditEntry = {
    id: `aud_${crypto.randomBytes(4).toString("hex")}`,
    timestamp: new Date().toISOString(),
    ...entry,
  };
  memoryAuditLog = [full, ...memoryAuditLog].slice(0, 100);
  await persist();
  return full;
}

export async function listAuditEntries(limit = 50): Promise<AuditEntry[]> {
  await ensureLoaded();
  return memoryAuditLog.slice(0, limit);
}

export function registerActionPackets(
  investigationId: string,
  packets: DefenseActionPacket[]
): void {
  for (const packet of packets) {
    actionStore.set(packet.id, { investigationId, packet });
  }
}

export function getRegisteredAction(
  actionId: string
): { investigationId: string; packet: DefenseActionPacket } | undefined {
  return actionStore.get(actionId);
}

export function updateRegisteredActionStatus(
  actionId: string,
  status: DefenseActionPacket["status"]
): DefenseActionPacket | undefined {
  const existing = actionStore.get(actionId);
  if (!existing) return undefined;
  existing.packet.status = status;
  return existing.packet;
}
