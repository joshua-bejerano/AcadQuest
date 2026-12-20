import React from "react";
import { href } from "../routes/routes";
import { illustration } from "../../../../packages/shared/illustrations";
import { categoryIcons } from "../../../../packages/shared/instructor";
import { markUrl } from "../../../../packages/shared/brand";
import { useDarkMode } from "../theme";

export function Brand() {
  const dark = useDarkMode();
  return (
    <div className="brand">
      <img
        src={dark ? markUrl.dark : markUrl.light}
        alt=""
        width={34}
        height={34}
      />
      AcadQuest
    </div>
  );
}
const art = Object.fromEntries(
  Object.values(categoryIcons).map((category) => [
    category,
    "data:image/svg+xml," + encodeURIComponent(illustration(category)),
  ]),
);
export function Navigation({
  brand,
  room,
  parent,
  onAccount,
  avatar,
  user,
}: {
  brand: React.ReactNode;
  room?: string;
  parent: string;
  onAccount: () => void;
  avatar: React.ReactNode;
  user: string;
}) {
  const rail = React.useRef<HTMLElement>(null);
  React.useLayoutEffect(() => {
    const nav = rail.current,
      link = nav?.querySelector<HTMLElement>("[aria-current=page]");
    if (nav && link) {
      const bounds = nav.getBoundingClientRect(),
        tab = link.getBoundingClientRect();
      if (tab.right > bounds.right || tab.left < bounds.left)
        nav.scrollLeft +=
          tab.left - bounds.left - (bounds.width - tab.width) / 2;
    }
  }, [parent]);
  return (
    <div className="masthead">
      {brand}
      <nav ref={rail} aria-label="Instructor pages">
        {Object.entries(categoryIcons).map(([x, category]) => (
          <a
            href={href(x, room)}
            role="button"
            key={x}
            title={x}
            aria-label={x}
            aria-current={parent === x ? "page" : undefined}
          >
            <img
              className="navArt"
              alt=""
              aria-hidden="true"
              src={art[category]}
            />
            <span>{x}</span>
          </a>
        ))}
      </nav>
      <button className="profile" aria-label="Account" onClick={onAccount}>
        {avatar}
        <span>{user.split(" ")[0]}</span>
      </button>
    </div>
  );
}
