import {
  privacySections,
  studentDeletion,
  instructorDeletion,
} from "../../../../../packages/shared/privacy";
import { DeleteAccount } from "./DeleteAccount";
import { infoContent } from "./content";

const contact =
  import.meta.env.VITE_SUPPORT_EMAIL?.trim() ||
  "bejerano.joshua.aldana@gmail.com";

export function InfoPage({ page }: { page: keyof typeof infoContent }) {
  const content = infoContent[page];
  return (
    <article className="infoPage">
      <h1>{content.title}</h1>
      {content.paragraphs.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
      {page === "Privacy" && (
        <>
          {privacySections.map(([heading, body]) => (
            <section key={heading}>
              <h2>{heading}</h2>
              <p>{body}</p>
            </section>
          ))}
          <section>
            <h2>Delete your account</h2>
            <p>{studentDeletion}</p>
            <p>{instructorDeletion}</p>
            <a href="/delete-account">Delete your AcadQuest account</a>
          </section>
        </>
      )}
      {page === "Delete account" && <DeleteAccount />}
      {["Delete account", "Support", "Privacy"].includes(page) && (
        <p>
          For help with AcadQuest or a privacy request, email{" "}
          <a href={"mailto:" + contact}>{contact}</a>. Never send your password.
        </p>
      )}
      {page === "About" && (
        <section id="application">
          <h2>Application information</h2>
          <p>AcadQuest · Version 1.0</p>
        </section>
      )}
    </article>
  );
}
