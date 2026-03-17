"use client";

import { FormEvent, useState } from "react";

export function AdminPanel() {
  const [adminKey, setAdminKey] = useState("");
  const [status, setStatus] = useState("");
  const [linkStatus, setLinkStatus] = useState("");
  const [urlInput, setUrlInput] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [ingestingLinks, setIngestingLinks] = useState(false);
  const [sources, setSources] = useState<string[]>([]);
  const [loadingSources, setLoadingSources] = useState(false);

  async function onVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setVerifying(true);
    setStatus("");

    try {
      const response = await fetch("/api/admin/verify", {
        method: "POST",
        headers: { "x-admin-key": adminKey }
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error ?? "Verification failed.");

      setUnlocked(true);
      setStatus("Admin access granted.");
      await loadSources();
    } catch (error) {
      setUnlocked(false);
      setStatus(error instanceof Error ? error.message : "Verification failed.");
    } finally {
      setVerifying(false);
    }
  }

  async function loadSources() {
    setLoadingSources(true);
    try {
      const response = await fetch("/api/admin/sources", {
        method: "GET",
        headers: { "x-admin-key": adminKey }
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error ?? "Failed to load sources.");
      setSources(json.sources ?? []);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Failed to load sources.");
    } finally {
      setLoadingSources(false);
    }
  }

  async function onDeleteSource(source: string) {
    setStatus("");
    try {
      const response = await fetch("/api/admin/source/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
        body: JSON.stringify({ source })
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error ?? "Delete failed.");
      await loadSources();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Delete failed.");
    }
  }

  async function onUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);

    setUploading(true);
    setStatus("");

    try {
      const response = await fetch("/api/ingest", {
        method: "POST",
        headers: { "x-admin-key": adminKey },
        body: formData
      });

      const json = await response.json();
      if (!response.ok) throw new Error(json.error ?? "Upload failed.");

      setStatus(
        `Indexed ${json.files} files (${json.chunks} chunks total). Skipped ${json.skipped ?? 0} unreadable files.`
      );
      form.reset();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function onIngestLinks(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const urls = urlInput
      .split(/\n|,/)
      .map((item) => item.trim())
      .filter(Boolean);

    if (!urls.length) {
      setLinkStatus("Please enter at least one valid URL.");
      return;
    }

    setIngestingLinks(true);
    setLinkStatus("");

    try {
      const response = await fetch("/api/ingest-link", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-key": adminKey
        },
        body: JSON.stringify({ urls })
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error ?? "Website indexing failed.");

      setLinkStatus(
        `Indexed ${json.links} links (${json.chunks} chunks total). Skipped ${json.skipped ?? 0}.`
      );
      setUrlInput("");
    } catch (error) {
      setLinkStatus(error instanceof Error ? error.message : "Website indexing failed.");
    } finally {
      setIngestingLinks(false);
    }
  }

  return (
    <main>
      <section className="hero card">
      <div className="header">
        <div>
          <h1>PDEU Admin Console</h1>
          <p className="small">
            Upload one or many files. Public users only see the chatbot, and answers improve as you add more documents.
          </p>
        </div>
      </div>
      </section>

      <section className="card">
        <h3>Admin Access</h3>
        <form onSubmit={onVerify} className="row">
          <input
            type="password"
            value={adminKey}
            onChange={(event) => setAdminKey(event.target.value)}
            placeholder="Enter admin key"
          />
          <button className="primary" type="submit" disabled={verifying || !adminKey}>
            {verifying ? "Verifying..." : unlocked ? "Verified" : "Unlock"}
          </button>
        </form>
        {!unlocked ? <p className="small">Upload section is locked until key is verified.</p> : null}
        {status ? <p className="small">{status}</p> : null}
      </section>

      {unlocked ? <section className="card">
        <h3>Bulk Upload Documents</h3>
        <p className="small">
          Supported: PDF, TXT, MD, CSV, JSON, HTML/XML, DOC/DOCX, PPT/PPTX, XLS/XLSX (best-effort for office binaries).
        </p>
        <form onSubmit={onUpload} className="row">
          <input
            type="file"
            name="files"
            accept=".pdf,.txt,.md,.csv,.json,.html,.htm,.xml,.log,.rtf,.doc,.docx,.ppt,.pptx,.xls,.xlsx"
            multiple
            required
          />
          <button className="primary" type="submit" disabled={uploading || !adminKey}>
            {uploading ? "Uploading..." : "Upload All"}
          </button>
        </form>
      </section> : null}

      {unlocked ? <section className="card">
        <h3>Ingest Website Links</h3>
        <p className="small">
          Add one or more website links (one per line). This section is separate from file uploads.
        </p>
        <form onSubmit={onIngestLinks}>
          <textarea
            rows={4}
            value={urlInput}
            onChange={(event) => setUrlInput(event.target.value)}
            placeholder={"https://example.com/page-1\nhttps://example.com/page-2"}
          />
          <div style={{ marginTop: 10 }}>
            <button className="primary" type="submit" disabled={ingestingLinks || !adminKey}>
              {ingestingLinks ? "Indexing Links..." : "Index Website Links"}
            </button>
          </div>
        </form>
        {linkStatus ? <p className="small">{linkStatus}</p> : null}
      </section> : null}

      {unlocked ? <section className="card">
        <div className="row">
          <h3>Manage Sources</h3>
          <button className="secondary" type="button" onClick={loadSources} disabled={loadingSources}>
            {loadingSources ? "Refreshing..." : "Refresh"}
          </button>
        </div>
        {sources.length === 0 ? (
          <p className="small">No sources found yet.</p>
        ) : (
          <div className="source-list">
            {sources.map((source) => (
              <div key={source} className="source-item">
                <span>{source}</span>
                <button className="danger" type="button" onClick={() => onDeleteSource(source)}>
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </section> : null}

      <footer className="footer-note">Created by Amodh</footer>
    </main>
  );
}
