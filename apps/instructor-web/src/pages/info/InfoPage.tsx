import {
  privacySections,
  studentDeletion,
  instructorDeletion,
} from "../../../../../packages/shared/privacy";
import { DeleteAccount } from "./DeleteAccount";

const contact =
  import.meta.env.VITE_SUPPORT_EMAIL?.trim() ||
  "bejerano.joshua.aldana@gmail.com";

const pages = {
  About: {
    title: "About AcadQuest",
    paragraphs: [
      "AcadQuest helps instructors organize classrooms, lessons, assessments, activities, and student progress in one place.",
      "The application is designed for classroom learning. Instructors manage classroom access and publish academic materials; students request enrollment and access approved classroom resources.",
    ],
  },
  Support: {
    title: "Support",
    paragraphs: [
      "For help with an account, classroom access, or academic material, contact your school administrator or the instructor who manages the classroom.",
      "If a lesson or document is unavailable, check its access dates and classroom membership with your instructor.",
    ],
  },
  Privacy: { title: "AcadQuest privacy policy", paragraphs: [] },
  "Delete account": { title: "Delete your AcadQuest account", paragraphs: [] },
  Terms: {
    title: "Terms of use",
    paragraphs: [
      "Use AcadQuest only for authorized educational activity. Keep account credentials private and do not attempt to access another person's classroom or academic records.",
      "Instructors are responsible for the materials they publish and for managing classroom membership. Students must follow their school's academic and technology policies when using the application.",
      "Access to lessons and other resources may be limited by instructor settings, classroom membership, and scheduled availability.",
    ],
  },
} as const;

export function InfoPage({ page }: { page: keyof typeof pages }) {
  const content = pages[page];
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
