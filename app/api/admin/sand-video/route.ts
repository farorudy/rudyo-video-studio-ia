import { createHash, timingSafeEqual } from "node:crypto";

export const runtime = "nodejs";
export const maxDuration = 20;

const generationUrl = "https://api.sand.ai/v2/generations";

function json(status: number, body: object) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function digest(value: string) {
  return createHash("sha256").update(value).digest();
}

async function handle(request: Request) {
  const adminToken = process.env.SAND_VIDEO_ADMIN_TOKEN?.trim();
  const apiKey = process.env.SAND_API_KEY?.trim();
  if (!adminToken || adminToken.length < 32 || !apiKey) {
    return json(503, { error: "Sand AI est en attente de configuration." });
  }

  const supplied = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1] ?? "";
  if (!timingSafeEqual(digest(supplied), digest(adminToken))) {
    return json(401, { error: "Jeton administrateur invalide." });
  }

  const create = request.method === "POST";
  let url = generationUrl;
  let body: string | undefined;
  if (create) {
    const input = await request.json().catch(() => null);
    const prompt = typeof input?.prompt === "string" ? input.prompt.trim() : "";
    const aspectRatio = input?.aspectRatio;
    if (!prompt || Array.from(prompt).length > 15_000 || !["16:9", "9:16"].includes(aspectRatio)) {
      return json(400, { error: "Vérifiez le prompt et le format vidéo." });
    }
    const duration = input.duration ?? 5;
    if (!Number.isInteger(duration) || duration < 4 || duration > 30) {
      return json(400, { error: "Choisissez une durée de 4 à 30 secondes." });
    }

    const parts: object[] = [{ type: "text", text: prompt }];
    const reference = input.referenceVideo;
    if (reference !== undefined && reference !== "") {
      if (typeof reference !== "string" || reference.length > 8192) {
        return json(400, { error: "Référence vidéo invalide." });
      }
      const value = reference.trim();
      const url = URL.canParse(value) ? new URL(value) : null;
      if (/^[1-9]\d{0,18}$/.test(value) && BigInt(value) <= BigInt("9223372036854775807")) {
        parts.push({ type: "reference_video", video: { assetId: value } });
      } else if (url?.protocol === "https:" && !url.username && !url.password && !url.hash) {
        parts.push({ type: "reference_video", video: { url: value } });
      } else {
        return json(400, { error: "Indiquez un lien HTTPS direct ou un identifiant vidéo Sand AI." });
      }
    }

    body = JSON.stringify({
      model: process.env.SAND_VIDEO_MODEL?.trim() || "magi-2",
      parts,
      duration,
      aspectRatio,
      generateAudio: false,
    });
  } else {
    const id = new URL(request.url).searchParams.get("id") ?? "";
    if (!/^\d{1,40}$/.test(id)) {
      return json(400, { error: "Identifiant de génération invalide." });
    }
    url += "/" + id;
  }

  try {
    const response = await fetch(url, {
      method: request.method,
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) {
      return json(response.status === 429 ? 429 : 502, {
        error: `Sand AI a renvoyé une erreur (HTTP ${response.status}).`,
      });
    }
    const result = await response.json();
    if (create) {
      if (typeof result?.id !== "string" || !/^\d{1,40}$/.test(result.id)) {
        return json(502, { error: "Sand AI a renvoyé un identifiant inattendu." });
      }
      return json(202, { id: result.id, status: "queued" });
    }
    if (typeof result?.status !== "string") {
      return json(502, { error: "Sand AI a renvoyé un statut inattendu." });
    }
    const videoUrl = result.status === "succeeded" && typeof result.output?.videoUrl === "string"
      && result.output.videoUrl.startsWith("https://") ? result.output.videoUrl : undefined;
    if (result.status === "succeeded" && !videoUrl) {
      return json(502, { error: "Le lien vidéo est indisponible." });
    }
    return json(200, { status: result.status, videoUrl });
  } catch {
    return json(502, {
      error: create
        ? "Sand AI n’a pas confirmé le lancement. Vérifiez la console Sand AI avant de relancer."
        : "Impossible de vérifier le statut auprès de Sand AI.",
    });
  }
}

export const POST = handle;
export const GET = handle;
