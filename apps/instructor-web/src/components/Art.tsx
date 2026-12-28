import {
  illustration,
  type Category,
} from "../../../../packages/shared/illustrations";
import { Media } from "./Discovery";
export function SubjectCover({ name }: { name: string }) {
  return (
    <div className="subjectCover" aria-hidden="true">
      <Media name={name} kind="Classes"/>
    </div>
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
