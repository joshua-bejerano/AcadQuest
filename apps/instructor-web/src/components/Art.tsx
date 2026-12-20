import {
  illustration,
  type Category,
} from "../../../../packages/shared/illustrations";
import { cover, subjectAbbreviation } from "../../../../packages/shared/design";
const photos = import.meta.glob(
  "../../../../packages/shared/assets/photos/*.jpg",
  { eager: true, import: "default" },
) as Record<string, string>;
export function photo(name: string) {
  return photos["../../../../packages/shared/assets/photos/" + name + ".jpg"];
}
export function SubjectCover({ name }: { name: string }) {
  return (
    <div className="subjectCover" aria-hidden="true">
      <b>{subjectAbbreviation(name)}</b>
    </div>
  );
}
export function Cover({ title, kind }: { title: string; kind?: string }) {
  return (
    <img
      className="cover"
      alt=""
      src={photo(kind || cover(title))}
      onError={(e) => {
        e.currentTarget.src = photo("campus");
      }}
    />
  );
}
export function Art({ name }: { name: Category }) {
  return (
    <img
      className="art"
      alt=""
      src={"data:image/svg+xml," + encodeURIComponent(illustration(name))}
    />
  );
}
