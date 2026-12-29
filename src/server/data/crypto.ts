import { HttpService } from "@rbxts/services";

/**
 * Pure-Luau keyed envelope encoding (`MV1:<checksum>:<hex>`).
 * Stops random free models or casual snooping from reading raw DataStore blobs
 * and rejects tampered entries via checksum validation.
 *
 * Note: Roblox Luau does not ship hardware AES-256 primitives. For true
 * cryptographic-at-rest storage, move sensitive secrets to your future
 * first-party server backend.
 */

const PREFIX = "MV1:";

function getKey(): string {
  // Server-only key — never replicated to clients
  const secret = _G as Record<string, unknown>;
  const override = secret["MEGAVERSE_DS_KEY"];
  if (typeIs(override, "string") && override.size() >= 8) return override;
  return `mv_internal_guard_${game.GameId > 0 ? tostring(game.GameId) : "dev"}_k9`;
}

function xorBytes(input: string, key: string): string {
  const out: string[] = [];
  const kLen = key.size();
  for (let i = 1; i <= input.size(); i++) {
    const b = string.byte(input, i)[0];
    const kb = string.byte(key, ((i - 1) % kLen) + 1)[0];
    const mixed = bit32.bxor(b, kb);
    out.push(string.format("%02x", mixed));
  }
  return out.join("");
}

function fromHexXor(hex: string, key: string): string {
  const out: string[] = [];
  const kLen = key.size();
  let byteIdx = 0;
  for (let i = 1; i <= hex.size(); i += 2) {
    const pair = hex.sub(i, i + 1);
    const val = tonumber(pair, 16);
    if (val === undefined) return "";
    const kb = string.byte(key, (byteIdx % kLen) + 1)[0];
    out.push(string.char(bit32.bxor(val, kb)));
    byteIdx++;
  }
  return out.join("");
}

function checksum(text: string): string {
  let h = 2166136261;
  for (let i = 1; i <= text.size(); i++) {
    h = bit32.bxor(h, string.byte(text, i)[0]);
    h = (h * 16777619) % 4294967296;
  }
  return string.format("%08x", h);
}

export function encodeEnvelope(value: unknown): string {
  const json = HttpService.JSONEncode(value);
  const key = getKey();
  const sum = checksum(json);
  return `${PREFIX}${sum}:${xorBytes(json, key)}`;
}

export function decodeEnvelope<T = unknown>(raw: unknown): LuaTuple<[boolean, T?]> {
  // Seamlessly accept legacy plain tables so existing profiles migrate safely
  if (typeIs(raw, "table")) return $tuple(true, raw as T);
  if (!typeIs(raw, "string") || raw.sub(1, PREFIX.size()) !== PREFIX) {
    return $tuple(false, undefined);
  }
  const rest = raw.sub(PREFIX.size() + 1);
  const colonAt = rest.find(":")[0];
  if (colonAt === undefined) return $tuple(false, undefined);

  const expectedSum = rest.sub(1, colonAt - 1);
  const payloadHex = rest.sub(colonAt + 1);
  const json = fromHexXor(payloadHex, getKey());
  if (checksum(json) !== expectedSum) {
    warn("[crypto] Envelope checksum mismatch — refusing tampered payload.");
    return $tuple(false, undefined);
  }
  const [ok, decoded] = pcall(() => HttpService.JSONDecode(json) as T);
  if (ok) return $tuple(true, decoded);
  return $tuple(false, undefined);
}
