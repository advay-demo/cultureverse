"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { getApiBaseUrl } from "@/lib/api";

export function CapsuleCreator({ isLiveApi }: { isLiveApi: boolean }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [accentTone, setAccentTone] = useState("acid");
  const [isPublic, setIsPublic] = useState(true);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isLiveApi) {
      setStatus(
        "Local preview mode: start Docker PostgreSQL + apps/api and sign in on My Universe to publish capsules.",
      );
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch(`${getApiBaseUrl()}/v1/capsules`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          title,
          description,
          accentTone,
          isPublic,
          items: [],
        }),
      });
      if (res.status === 401) {
        setStatus("Sign in on My Universe first to create a Culture Capsule.");
      } else if (!res.ok) {
        const err = await res.json().catch(() => null);
        setStatus(err?.message ?? "Could not create capsule.");
      } else {
        const created = await res.json();
        router.push(`/capsules/${created.slug}`);
        router.refresh();
      }
    } catch {
      setStatus("API unreachable.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="pg-form" onSubmit={onSubmit}>
      <div className="pg-field">
        <label htmlFor="cap-title">Capsule title</label>
        <input
          id="cap-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Late-Night Coastal Cinema"
          minLength={3}
          required
        />
      </div>
      <div className="pg-field">
        <label htmlFor="cap-desc">Editorial description</label>
        <textarea
          id="cap-desc"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="A thread of harbor towns, foghorns, and slow ferries."
          rows={3}
          minLength={8}
          required
        />
      </div>
      <div className="pg-field">
        <label htmlFor="cap-tone">Cover tone</label>
        <select
          id="cap-tone"
          value={accentTone}
          onChange={(e) => setAccentTone(e.target.value)}
        >
          <option value="acid">Obsidian &amp; Crimson</option>
          <option value="pink">Editorial Pink</option>
          <option value="blue">Archive Blue</option>
          <option value="orange">Signal Orange</option>
          <option value="violet">Nocturne Violet</option>
          <option value="paper">Gallery Paper</option>
        </select>
      </div>
      <label style={{ display: "flex", gap: "0.5rem", alignItems: "center", fontFamily: "var(--mono)", fontSize: "0.62rem" }}>
        <input
          type="checkbox"
          checked={isPublic}
          onChange={(e) => setIsPublic(e.target.checked)}
        />
        PUBLIC &amp; SHAREABLE
      </label>
      <button type="submit" className="btn-cv btn-cv--crimson" disabled={busy}>
        {busy ? "Creating…" : "Create Capsule +"}
      </button>
      {status && (
        <p className="pg-meta" role="status">
          {status}
        </p>
      )}
    </form>
  );
}
