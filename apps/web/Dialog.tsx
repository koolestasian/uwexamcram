import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import type { Course } from "../../packages/core";
export function Dialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      onCancel={onClose}
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section>
        <div className="row between">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={onClose}>
            <X />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  );
}
export function Coverage({ course: c }: { course: Course }) {
  return (
    <>
      <h3>
        {c.code} · {c.assessment}
      </h3>
      <p>{c.scope}</p>
      <p>
        {c.relevance} practice based on historical formats. {c.offering}.
      </p>
      <p>
        {c.count} original{" "}
        {c.engine === "essay"
          ? "prompts for self-assessment"
          : "problems with independently computed checks"}
        .{" "}
        {c.reviewed
          ? "Reviewed by a contributor."
          : "Preview awaiting independent human review."}
      </p>
      <h3>Source links</h3>
      {c.sources.map((s, i) => (
        <p key={s.id}>
          <a href={s.url} rel="noreferrer" target="_blank">
            {i === 0 ? "Course resources" : "Practice source " + i} ↗
          </a>{" "}
          · checked {s.observed}
        </p>
      ))}
      <small>
        Independent project. Follow your instructor’s current course policies.
        Practice covers the topics listed above only.
      </small>
    </>
  );
}
