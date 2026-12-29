import { verifyEmailTransport } from "../apps/server/email.ts";

import { resolveCname, resolveTxt } from "node:dns/promises";
if (
  !(await verifyEmailTransport(async (domain, records) => {
    let valid = true;
    for (const record of records) {
      if (!["TXT", "CNAME"].includes(record.type)) continue;
      const name = record.name + "." + domain;
      const values: string[] = await (
        record.type === "CNAME"
          ? resolveCname(name)
          : resolveTxt(name).then((rows) => rows.map((row) => row.join("")))
      ).catch(() => []);
      if (!values.includes(record.value)) {
        console.error(
          "Missing or incorrect",
          record.type,
          name,
          "expected",
          record.value,
        );
        valid = false;
      }
    }
    return valid;
  }))
)
  process.exitCode = 1;
