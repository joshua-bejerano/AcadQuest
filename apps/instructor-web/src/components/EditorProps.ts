import type React from "react";
import type { Question } from "../../../../packages/shared";
export type EditorProps = {
  draft?: import("../../../../packages/shared/teaching").Draft;
  initial?: {
    file?: string;
    fileName?: string;
    hidden?: boolean;
    term?: string;
    type?: string;
    start?: number;
    title: string;
    format?:"Video"|"File"|"Text";videoUrl?:string;body?: string;
    questions?: Question[];
    seconds?: number | string;
    minutes?: string;
    pass?: number | string;
    end?: number;
  };
  busy: boolean;
  roomName?: string;
  cancel: () => void;
  locked: boolean;
  dirty: React.MutableRefObject<boolean>;
  save: (
    data: object,
    publish?: boolean,
    wrap?: (data: object) => object,
  ) => void;
};
