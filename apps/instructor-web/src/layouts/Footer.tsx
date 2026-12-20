import { credit } from "../../../../packages/shared/brand";
import { href } from "../routes/routes";

export function Footer({
  instructor = false,
  room,
}: {
  instructor?: boolean;
  room?: string;
}) {
  const columns: Record<string, string[]> = instructor
    ? {
        Teaching: ["Classes", "Lessons", "Assessments", "Question Banks"],
        Classroom: ["Activities", "Students", "Attendance", "Grades", "Rewards"],
        AcadQuest: ["Dashboard", "Settings", "Support", "About"],
      }
    : {
        AcadQuest: ["About", "Login"],
        Help: ["Support", "Application information"],
      };
  const labels: Record<string, string> = {
    About: "About AcadQuest",
    Login: "Instructor sign in",
    Support: "Get support",
  };
  return (
    <footer className="siteFooter">
      <div className="footerSections">
        {Object.entries(columns).map(([title, links]) => (
          <section key={title}>
            <h2>{title}</h2>
            {links.map((page) => (
              <a
                key={page}
                href={
                  page === "Application information"
                    ? "/about#application"
                    : href(
                        page,
                        ["About", "Support", "Settings"].includes(page)
                          ? undefined
                          : room,
                      )
                }
              >
                {labels[page] || page}
              </a>
            ))}
          </section>
        ))}
      </div>
      <div className="footerLegal">
        <span>© {new Date().getFullYear()} AcadQuest</span>
        <a href="/privacy">Privacy policy</a>
        <a href="/terms">Terms of use</a>
        <small>{credit}</small>
      </div>
    </footer>
  );
}
