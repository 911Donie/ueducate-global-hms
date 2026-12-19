"use client";

import { useState, type ChangeEvent } from "react";
import {
  DOCUMENT_TYPES, MAX_DOCUMENTS, MAX_DOCUMENT_BYTES, MAX_TOTAL_BYTES,
  RESOURCE_KINDS, extensionOf, formatBytes,
} from "@/lib/constants";
import type { ResourceKind } from "@/lib/types";

const ACCEPT = Object.keys(DOCUMENT_TYPES).map((e) => `.${e}`).join(",");

/** Teacher: fields for sharing a resource. Picking "Document" swaps in a file picker (up to 5 files). */
export function ResourceFields({ courses, defaultCourse }: { courses: { id: string; title: string }[]; defaultCourse: string }) {
  const [kind, setKind] = useState<ResourceKind>("link");
  const [picked, setPicked] = useState<File[]>([]);
  const [problem, setProblem] = useState("");
  const isDoc = kind === "document";

  function onFiles(e: ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files ?? [])];
    let error = "";
    if (files.length > MAX_DOCUMENTS) error = `You can attach at most ${MAX_DOCUMENTS} documents. You picked ${files.length}; choose again.`;
    else if (files.some((f) => !DOCUMENT_TYPES[extensionOf(f.name)])) error = "Some files are not supported documents. Use PDF, Word, PowerPoint, Excel, text or image files.";
    else if (files.some((f) => f.size > MAX_DOCUMENT_BYTES)) error = `Each document must be under ${formatBytes(MAX_DOCUMENT_BYTES)}.`;
    else if (files.reduce((s, f) => s + f.size, 0) > MAX_TOTAL_BYTES) error = `All documents together must be under ${formatBytes(MAX_TOTAL_BYTES)}.`;
    setProblem(error);
    // Clearing the input means an invalid selection can never be submitted.
    if (error) e.target.value = "";
    setPicked(error ? [] : files);
  }

  return (
    <>
      <div className="field">
        <label htmlFor="courseId">Course</label>
        <select id="courseId" name="courseId" className="select" required defaultValue={defaultCourse}>
          <option value="" disabled>Select a course…</option>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor="kind">Type</label>
        <select id="kind" name="kind" className="select" value={kind}
          onChange={(e) => { setKind(e.target.value as ResourceKind); setPicked([]); setProblem(""); }}>
          {RESOURCE_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor="r-title">Title</label>
        <input id="r-title" name="title" className="input" required placeholder="e.g. Mother sauces cheat sheet" />
      </div>

      {isDoc && (
        <div className="field">
          <label htmlFor="files">Documents <span className="muted small">(up to {MAX_DOCUMENTS})</span></label>
          <input id="files" name="files" type="file" className="input" multiple accept={ACCEPT}
            required onChange={onFiles} aria-describedby="files-hint" />
          <span id="files-hint" className="hint">
            PDF, Word, PowerPoint, Excel, text or images. Up to {MAX_DOCUMENTS} files, {formatBytes(MAX_DOCUMENT_BYTES)} each,
            {" "}{formatBytes(MAX_TOTAL_BYTES)} in total.
          </span>
          {problem && <p className="alert alert-error small" role="alert">{problem}</p>}
          {picked.length > 0 && (
            <ul className="file-list" aria-label="Chosen documents">
              {picked.map((f) => (
                <li key={f.name + f.size}><span>{f.name}</span><span className="muted">{formatBytes(f.size)}</span></li>
              ))}
              <li className="muted small">{picked.length} of {MAX_DOCUMENTS} documents</li>
            </ul>
          )}
        </div>
      )}

      {!isDoc && kind !== "note" && (
        <div className="field">
          <label htmlFor="url">URL</label>
          <input id="url" name="url" type="url" className="input" placeholder="https://…" required />
        </div>
      )}
      {kind === "note" && <input type="hidden" name="url" value="" />}

      <div className="field">
        <label htmlFor="description">{kind === "note" ? "Note" : "Description (optional)"}</label>
        <textarea id="description" name="description" className="textarea" required={kind === "note"} />
      </div>
    </>
  );
}
