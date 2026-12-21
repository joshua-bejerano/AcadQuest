import { credit } from "../../../../packages/shared/brand";
import { href } from "../routes/routes";

export function Footer({ instructor = false }: { instructor?: boolean }) {
  const columns: Record<string, string[]> = {
    AcadQuest: ["About", "Login"],
    Help: ["Support", "Application information", "Delete account"],
  };
  const labels: Record<string, string> = {
    About: "About AcadQuest",
    Login: "Instructor sign in",
    Support: "Get support",
  };
  return (
    <footer className="siteFooter">
      {!instructor && (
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
                      : href(page)
                  }
                >
                  {labels[page] || page}
                </a>
              ))}
            </section>
          ))}
        </div>
      )}
      <div className="footerLegal">
        {instructor && (
          <>
            <a href="/support">Support</a>
            <a href="/about">About</a>
          </>
        )}
        <span>© {new Date().getFullYear()} AcadQuest</span>
        <a href="/privacy">Privacy policy</a>
        <a href="/terms">Terms of use</a>
        <small>{credit}</small>
      </div>
    </footer>
  );
}
