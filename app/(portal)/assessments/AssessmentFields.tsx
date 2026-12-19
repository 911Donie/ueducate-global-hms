"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { ASSESSMENT_TYPES } from "@/lib/constants";

interface DraftQuestion {
  key: number;
  prompt: string;
  options: string[];
  answer: number;
}

let seq = 1;
const blank = (): DraftQuestion => ({ key: seq++, prompt: "", options: ["", "", "", ""], answer: 0 });

export function AssessmentFields({ courses, minDate }: { courses: { id: string; label: string }[]; minDate: string }) {
  const [type, setType] = useState("assignment");
  const [questions, setQuestions] = useState<DraftQuestion[]>(() => [blank()]);

  const update = (key: number, fn: (q: DraftQuestion) => DraftQuestion) =>
    setQuestions((qs) => qs.map((q) => (q.key === key ? fn(q) : q)));

  const payload = JSON.stringify(
    questions.map((q) => {
      const filled = q.options.map((o, i) => ({ o: o.trim(), i })).filter((x) => x.o);
      return {
        prompt: q.prompt,
        options: filled.map((x) => x.o),
        answer: filled.findIndex((x) => x.i === q.answer),
      };
    }),
  );

  return (
    <div className="form-stack">
      <div className="form-grid">
        <div className="field">
          <label htmlFor="courseId">Course</label>
          <select id="courseId" name="courseId" className="select" required defaultValue="">
            <option value="" disabled>Select a course…</option>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="type">Type</label>
          <select id="type" name="type" className="select" value={type} onChange={(e) => setType(e.target.value)}>
            {ASSESSMENT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </div>
        <div className="field full">
          <label htmlFor="a-title">Title</label>
          <input id="a-title" name="title" className="input" required placeholder={type === "quiz" ? "e.g. Mother sauces quiz" : type === "exam" ? "e.g. End-semester practical" : "e.g. Menu planning project"} />
        </div>
        <div className="field">
          <label htmlFor="dueDate">{type === "exam" ? "Exam date" : "Due date"}</label>
          <input id="dueDate" name="dueDate" type="date" className="input" required min={minDate} />
          <span className="hint">Shows on students&apos; calendars on this date.</span>
        </div>
        <div className="field">
          <label htmlFor="maxMarks">Maximum marks</label>
          {type === "quiz" ? (
            <input id="maxMarks" className="input" value={`${questions.length} (1 per question)`} readOnly aria-readonly="true" />
          ) : (
            <input id="maxMarks" name="maxMarks" type="number" className="input" min={1} max={1000} defaultValue={type === "exam" ? 50 : 20} required />
          )}
        </div>
        <div className="field full">
          <label htmlFor="a-desc">Instructions</label>
          <textarea id="a-desc" name="description" className="textarea" placeholder={type === "exam" ? "Syllabus, venue and time" : "What students need to do"} />
        </div>
      </div>

      {type === "quiz" && (
        <fieldset className="form-stack" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="label" style={{ marginBottom: 10 }}>Quiz questions</legend>
          <input type="hidden" name="questions" value={payload} />
          {questions.map((q, qi) => (
            <div className="builder-q" key={q.key}>
              <div className="row between">
                <strong className="small">Question {qi + 1}</strong>
                {questions.length > 1 && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setQuestions((qs) => qs.filter((x) => x.key !== q.key))}
                    aria-label={`Remove question ${qi + 1}`}>
                    <Icon name="trash" size={16} /> Remove
                  </button>
                )}
              </div>
              <input className="input" placeholder="Question prompt" aria-label={`Question ${qi + 1} prompt`} value={q.prompt}
                onChange={(e) => update(q.key, (x) => ({ ...x, prompt: e.target.value }))} />
              <span className="hint">Fill in at least two options and select the correct one.</span>
              {q.options.map((opt, oi) => (
                <div className="builder-opt" key={oi}>
                  <input type="radio" name={`correct-${q.key}`} checked={q.answer === oi}
                    onChange={() => update(q.key, (x) => ({ ...x, answer: oi }))}
                    aria-label={`Mark option ${oi + 1} as correct`} />
                  <input className="input" placeholder={`Option ${oi + 1}`} value={opt} aria-label={`Question ${qi + 1} option ${oi + 1}`}
                    onChange={(e) => update(q.key, (x) => ({ ...x, options: x.options.map((o, i) => (i === oi ? e.target.value : o)) }))} />
                  {q.answer === oi ? <span className="badge badge-success">Correct</span> : <span style={{ width: 70 }} />}
                </div>
              ))}
            </div>
          ))}
          <div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setQuestions((qs) => [...qs, blank()])}>
              <Icon name="plus" size={16} /> Add question
            </button>
          </div>
        </fieldset>
      )}
    </div>
  );
}
