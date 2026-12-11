import {
  MAX_PRESETS_PER_LOADOUT,
  parseCrosshairConfig,
  type CrosshairConfig,
  type CrosshairLoadout,
  type CrosshairProfile,
} from "../types/crosshair";

export const CROSSHAIR_CODE_PREFIX = "LUAIR-CH1:";
export const LOADOUT_CODE_PREFIX = "LUAIR-LO1:";

interface ExportedCrosshairEnvelope {
  schema: "luair-crosshair";
  version: 2;
  name?: string;
  crosshair: CrosshairConfig;
}

export type CrosshairImportResult =
  | {
      ok: true;
      config: CrosshairConfig;
      name?: string;
      format: "code" | "json";
    }
  | {
      ok: false;
      error: string;
    };

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const mod = padded.length % 4;
  const full = mod === 0 ? padded : padded + "=".repeat(4 - mod);
  const binary = atob(full);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function hasCrosshairPayloadKeys(obj: Record<string, unknown>): boolean {
  const candidate =
    typeof obj.crosshair === "object" && obj.crosshair !== null
      ? (obj.crosshair as Record<string, unknown>)
      : typeof obj.data === "object" && obj.data !== null
        ? (obj.data as Record<string, unknown>)
        : obj;

  const knownKeys = [
    "color",
    "length",
    "thickness",
    "gap",
    "dot",
    "dotSize",
    "tShape",
    "hasCircle",
    "circleRadius",
    "outline",
    "colorMode",
    "imgSrc",
  ];
  return knownKeys.some((key) => key in candidate);
}

export function encodeCrosshairCode(config: CrosshairConfig, name?: string): string {
  const normalized = parseCrosshairConfig(config);
  const payload = name?.trim()
    ? { name: name.trim(), ...normalized }
    : normalized;
  const json = JSON.stringify(payload);
  return `${CROSSHAIR_CODE_PREFIX}${bytesToBase64Url(new TextEncoder().encode(json))}`;
}

export function exportCrosshairJson(config: CrosshairConfig, name?: string): string {
  const envelope: ExportedCrosshairEnvelope = {
    schema: "luair-crosshair",
    version: 2,
    ...(name?.trim() ? { name: name.trim() } : {}),
    crosshair: parseCrosshairConfig(config),
  };
  return JSON.stringify(envelope, null, 2);
}

export function importCrosshairInput(raw: string): CrosshairImportResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      ok: false,
      error: "Paste a LUAIR-CH1: Base64 share code or a .luair / .json configuration.",
    };
  }

  if (trimmed.toUpperCase().startsWith(CROSSHAIR_CODE_PREFIX)) {
    const encoded = trimmed.slice(CROSSHAIR_CODE_PREFIX.length).trim();
    if (!encoded) {
      return {
        ok: false,
        error: "Share code is empty after LUAIR-CH1: prefix.",
      };
    }
    try {
      const jsonStr = new TextDecoder().decode(base64UrlToBytes(encoded));
      const parsed: unknown = JSON.parse(jsonStr);
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        return {
          ok: false,
          error: "Decoded share code does not contain a valid crosshair object.",
        };
      }
      const record = parsed as Record<string, unknown>;
      const name =
        typeof record.name === "string" && record.name.trim().length > 0
          ? record.name.trim()
          : undefined;
      return {
        ok: true,
        config: parseCrosshairConfig(record),
        name,
        format: "code",
      };
    } catch {
      return {
        ok: false,
        error: "Invalid or corrupted LUAIR-CH1: Base64 share code.",
      };
    }
  }

  // Try JSON first.
  if (trimmed.startsWith("{")) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        return { ok: false, error: "Crosshair JSON must be an object." };
      }
      const record = parsed as Record<string, unknown>;
      if (!hasCrosshairPayloadKeys(record)) {
        return {
          ok: false,
          error: "JSON object does not contain recognizable crosshair settings.",
        };
      }
      const name =
        typeof record.name === "string" && record.name.trim().length > 0
          ? record.name.trim()
          : undefined;
      return {
        ok: true,
        config: parseCrosshairConfig(record),
        name,
        format: "json",
      };
    } catch {
      return { ok: false, error: "Invalid JSON syntax." };
    }
  }

  // Fallback: try raw Base64-encoded JSON string without prefix.
  try {
    const jsonStr = new TextDecoder().decode(base64UrlToBytes(trimmed));
    const parsed: unknown = JSON.parse(jsonStr);
    if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
      const record = parsed as Record<string, unknown>;
      if (hasCrosshairPayloadKeys(record)) {
        const name =
          typeof record.name === "string" && record.name.trim().length > 0
            ? record.name.trim()
            : undefined;
        return {
          ok: true,
          config: parseCrosshairConfig(record),
          name,
          format: "code",
        };
      }
    }
  } catch {
    // Fall through to unified error message.
  }

  return {
    ok: false,
    error: "Unrecognized format. Provide a LUAIR-CH1: code, Base64 string, or JSON.",
  };
}

export interface ExportedLoadoutEnvelope {
  schema: "luair-loadout";
  version: 1;
  name: string;
  hotkey: string | null;
  profiles: CrosshairProfile[];
}

export type LoadoutImportResult =
  | {
      ok: true;
      loadout: CrosshairLoadout;
      format: "code" | "json";
    }
  | {
      ok: false;
      error: string;
    };

function normalizeImportedLoadout(raw: unknown): CrosshairLoadout | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  const rawProfiles = Array.isArray(obj.profiles) ? obj.profiles : null;
  if (!rawProfiles || rawProfiles.length === 0) {
    return null;
  }
  const profiles: CrosshairProfile[] = rawProfiles
    .slice(0, MAX_PRESETS_PER_LOADOUT)
    .map((entry, idx) => {
      const rec =
        typeof entry === "object" && entry !== null ? (entry as Record<string, unknown>) : {};
      const name =
        typeof rec.name === "string" && rec.name.trim().length > 0
          ? rec.name.trim().slice(0, 48)
          : `Preset ${idx + 1}`;
      const hotkey =
        typeof rec.hotkey === "string" && rec.hotkey.trim().length > 0
          ? rec.hotkey.trim()
          : null;
      return {
        id: `slot-${Date.now()}-${idx + 1}`,
        name,
        hotkey,
        config: parseCrosshairConfig(rec.config ?? rec),
      };
    });

  const loadoutName =
    typeof obj.name === "string" && obj.name.trim().length > 0
      ? obj.name.trim().slice(0, 48)
      : "Imported Loadout";
  const loadoutHotkey =
    typeof obj.hotkey === "string" && obj.hotkey.trim().length > 0
      ? obj.hotkey.trim()
      : null;

  return {
    id: `loadout-${Date.now()}`,
    name: loadoutName,
    hotkey: loadoutHotkey,
    profiles,
  };
}

export function encodeLoadoutCode(loadout: CrosshairLoadout): string {
  const cleanProfiles = loadout.profiles.slice(0, MAX_PRESETS_PER_LOADOUT).map((p, idx) => ({
    id: p.id || `slot-${idx + 1}`,
    name: p.name,
    hotkey: p.hotkey,
    config: parseCrosshairConfig(p.config),
  }));
  const envelope: ExportedLoadoutEnvelope = {
    schema: "luair-loadout",
    version: 1,
    name: loadout.name,
    hotkey: loadout.hotkey,
    profiles: cleanProfiles,
  };
  const json = JSON.stringify(envelope);
  return `${LOADOUT_CODE_PREFIX}${bytesToBase64Url(new TextEncoder().encode(json))}`;
}

export function exportLoadoutJson(loadout: CrosshairLoadout): string {
  const cleanProfiles = loadout.profiles.slice(0, MAX_PRESETS_PER_LOADOUT).map((p, idx) => ({
    id: p.id || `slot-${idx + 1}`,
    name: p.name,
    hotkey: p.hotkey,
    config: parseCrosshairConfig(p.config),
  }));
  const envelope: ExportedLoadoutEnvelope = {
    schema: "luair-loadout",
    version: 1,
    name: loadout.name,
    hotkey: loadout.hotkey,
    profiles: cleanProfiles,
  };
  return JSON.stringify(envelope, null, 2);
}

export function importLoadoutInput(raw: string): LoadoutImportResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      ok: false,
      error: "Paste a LUAIR-LO1: loadout code or a .luair-loadout.json file.",
    };
  }

  if (trimmed.toUpperCase().startsWith(LOADOUT_CODE_PREFIX)) {
    const encoded = trimmed.slice(LOADOUT_CODE_PREFIX.length).trim();
    if (!encoded) {
      return { ok: false, error: "Loadout share code is empty after LUAIR-LO1: prefix." };
    }
    try {
      const jsonStr = new TextDecoder().decode(base64UrlToBytes(encoded));
      const parsed: unknown = JSON.parse(jsonStr);
      const loadout = normalizeImportedLoadout(parsed);
      if (!loadout) {
        return { ok: false, error: "Decoded loadout code has no valid presets." };
      }
      return { ok: true, loadout, format: "code" };
    } catch {
      return { ok: false, error: "Invalid or corrupted LUAIR-LO1: loadout code." };
    }
  }

  try {
    const parsed: unknown = JSON.parse(trimmed);
    const loadout = normalizeImportedLoadout(parsed);
    if (!loadout) {
      return {
        ok: false,
        error: "Loadout JSON must include a non-empty profiles array.",
      };
    }
    return { ok: true, loadout, format: "json" };
  } catch {
    return {
      ok: false,
      error: "Unrecognized format. Provide a LUAIR-LO1: loadout code or JSON.",
    };
  }
}
