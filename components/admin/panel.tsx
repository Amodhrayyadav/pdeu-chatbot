"use client";

import { FormEvent, useState } from "react";

export function AdminPanel() {
  const [adminKey, setAdminKey] = useState("");
  const [status, setStatus] = useState("");
  const [uploading, setUploading] = useState(false);
  const [clearing, setClearing] = useState(false);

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

      setStatus(`Indexed ${json.files} files (${json.chunks} chunks total).`);
      form.reset();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function onClear() {
    setClearing(true);
    setStatus("");

    try {
      const response = await fetch("/api/knowledge/reset", {
        method: "POST",
        headers: { "x-admin-key": adminKey }
      });

      const json = await response.json();
      if (!response.ok) throw new Error(json.error ?? "Clear failed.");

      setStatus(`Knowledge cleared. Removed ${json.removed} chunks.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Clear failed.");
    } finally {
      setClearing(false);
    }
  }

  return (
    <main>
      <div className="header">
        <div>
          <h1>PDEU Admin Console</h1>
          <p className="small">Upload many PDFs at once. Public users will only see chat on home page.</p>
        </div>
      </div>

      <section className="card">
        <h3>Admin Access</h3>
        <input
          type="password"
          value={adminKey}
          onChange={(event) => setAdminKey(event.target.value)}
          placeholder="Enter admin key"
        />
      </section>

      <section className="card">
        <h3>Bulk Upload PDEU PDFs</h3>
        <form onSubmit={onUpload} className="row">
          <input type="file" name="files" accept="application/pdf" multiple required />
          <button className="primary" type="submit" disabled={uploading || !adminKey}>
            {uploading ? "Uploading..." : "Upload All"}
          </button>
          <button className="danger" type="button" onClick={onClear} disabled={clearing || !adminKey}>
            {clearing ? "Clearing..." : "Clear Knowledge"}
          </button>
        </form>
        {status ? <p className="small">{status}</p> : null}
      </section>
    </main>
  );
}
