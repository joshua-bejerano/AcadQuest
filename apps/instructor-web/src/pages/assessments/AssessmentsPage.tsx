import React from "react";
import type { Room } from "../../../../../packages/shared";
import { AssessmentTable } from "../../features/assessments/AssessmentTable";
export function AssessmentsPage({
  r,
  search,
  status,
  form,
  action,
  segment,
  draftList,
  remove,
}: {
  r: Room;
  search: string;
  status: string;
  form: import("../../components/ActionForm").RecordForm;
  action: (op: string, data: object) => Promise<unknown>;
  segment: (x: string) => void;
  draftList: React.ReactNode;
  remove: (id: string, title: string) => void;
}) {
  return (
    <>
      {(status === "Draft" || status === "All") && draftList}
      {status === "Draft" && !draftList && <p>No matching drafts</p>}
      <AssessmentTable
        form={form}
        action={action}
        room={r}
        query={search}
        status={status}
        set={segment}
        remove={remove}
      />
    </>
  );
}
