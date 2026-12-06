"use client";

import { useState, type FormEvent } from "react";

export default function SandVideoPage() {
  const [token, setToken] = useState("");
  const [prompt, setPrompt] = useState("");
  const [duration, setDuration] = useState("5");
  const [referenceVideo, setReferenceVideo] = useState("");
  const [aspectRatio, setAspectRatio] = useState("16:9");
  const [generationId, setGenerationId] = useState("");
  const [status, setStatus] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function requestVideo(create: boolean) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const endpoint = "/api/admin/sand-video";
      const response = await fetch(create ? endpoint : `${endpoint}?id=${encodeURIComponent(generationId.trim())}`, {
        method: create ? "POST" : "GET",
        headers: { Authorization: `Bearer ${token.trim()}`, "Content-Type": "application/json" },
        body: create ? JSON.stringify({ prompt, aspectRatio, duration: Number(duration), referenceVideo: referenceVideo.trim() }) : undefined,
        cache: "no-store",
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      if (create) setGenerationId(result.id);
      setStatus(result.status);
      setVideoUrl(result.videoUrl ?? "");
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "La requête a échoué.");
    } finally {
      setBusy(false);
    }
  }

  function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void requestVideo(true);
  }

  const field = "w-full rounded-md border border-slate-600 bg-slate-900 p-3";
  const button = "rounded-md bg-cyan-300 px-4 py-2 font-semibold text-slate-950 disabled:opacity-50";

  return (
    <main className="min-h-screen bg-slate-950 px-5 py-16 text-slate-100">
      <section className="mx-auto max-w-xl space-y-5">
        <h1 className="text-3xl font-bold">Génération vidéo Sand AI</h1>
        <p>Créez un plan à partir d’un prompt ou modifiez une vidéo de référence. Sand AI facture la génération.</p>
        <form className="space-y-4" onSubmit={generate}>
          <label className="block">Jeton administrateur
            <input className={field} type="password" autoComplete="off" value={token} onChange={(event) => setToken(event.target.value)} required />
          </label>
          <label className="block">Description du plan
            <textarea className={field} rows={5} value={prompt} maxLength={15000} onChange={(event) => setPrompt(event.target.value)} required />
          </label>
          <label className="block">Vidéo de référence (facultative)
            <input className={field} value={referenceVideo} onChange={(event) => setReferenceVideo(event.target.value)} placeholder="Lien HTTPS direct ou identifiant Sand AI" maxLength={8192} />
            <span className="text-sm text-slate-300">MP4 ou MOV, de 2 à 30 secondes.</span>
          </label>
          <label className="block">Durée de sortie en secondes
            <input className={field} type="number" min={4} max={30} step={1} required value={duration} onChange={(event) => setDuration(event.target.value)} />
          </label>
          <label className="block">Format
            <select className={field} value={aspectRatio} onChange={(event) => setAspectRatio(event.target.value)}>
              <option value="16:9">Horizontal 16:9</option>
              <option value="9:16">Vertical 9:16</option>
            </select>
          </label>
          <button className={button} disabled={busy || !token.trim() || !prompt.trim()}>Lancer la génération</button>
        </form>
        <label className="block">Identifiant de génération
          <input className={field} value={generationId} inputMode="numeric" onChange={(event) => {
            setGenerationId(event.target.value);
            setStatus("");
            setVideoUrl("");
          }} disabled={busy} />
        </label>
        <button className={button} type="button" disabled={busy || !token.trim() || !generationId.trim()} onClick={() => void requestVideo(false)}>
          Vérifier le statut
        </button>
        {busy && <p role="status">Requête en cours…</p>}
        {status && <p role="status">Statut Sand AI · {status}</p>}
        {error && <p role="alert" className="text-amber-300">{error}</p>}
        {videoUrl && <a className="text-cyan-300 underline" href={videoUrl} target="_blank" rel="noreferrer">Ouvrir la vidéo</a>}
      </section>
    </main>
  );
}
