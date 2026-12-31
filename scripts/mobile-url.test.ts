import assert from "node:assert/strict";
import {backendOrigin} from "../packages/shared/deployment.ts";
import { apiUrl } from "../apps/mobile/api-url.ts";
import { redirectSystemPath } from "../apps/mobile/src/app/+native-intent.ts";
for (const path of [
  "/search",
  "acadquest://search?q=test",
  "acadquest:///search",
  "exp://localhost/--/search",
]) {
  assert.equal(redirectSystemPath({ path, initial: true }), "/");
  assert.equal(redirectSystemPath({ path, initial: false }), path);
}
assert.equal(
  redirectSystemPath({ path: "/classroom?roomId=a", initial: true }),
  "/classroom?roomId=a",
);

for (const path of [
  "https://user@cogni-learning.online/verify-email#test",
  "https://invalid.example/delete-account#test",
  "acadquest:///verify-email#test",
]) assert.equal(redirectSystemPath({path, initial:false}), "/");
for (const platform of ["ios", "android"]) {
  assert.equal(
    apiUrl("metro", "192.168.1.2:8081", platform),
    "http://192.168.1.2:4000",
  );
  assert.throws(() => apiUrl("metro", undefined, platform, false));
  assert.equal(
    apiUrl(undefined, "192.168.1.2:8081", platform),
    "http://192.168.1.2:4000",
  );
  assert.equal(
    apiUrl(undefined, "exp://10.0.0.8:8081", platform),
    "http://10.0.0.8:4000",
  );
  assert.equal(
    apiUrl("https://api.example.org/", "192.168.1.2:8081", platform),
    "https://api.example.org",
  );
  assert.equal(
    apiUrl("https://classes.example.org/", undefined, platform, false),
    "https://classes.example.org",
  );
  for (const url of [
    undefined,
    "http://localhost:4000",
    "https://example.org/api/v1",
  ])
    assert.throws(
      () => apiUrl(url, undefined, platform, false),
      /EXPO_PUBLIC_API_URL/,
    );
}
assert.equal(
  apiUrl(undefined, "127.0.0.1:8081", "android"),
  backendOrigin,
);
assert.equal(apiUrl(undefined, undefined, "ios"), backendOrigin);
for(const platform of ["android","ios"])
  assert.equal(apiUrl("metro","exp://project.exp.direct:80",platform),backendOrigin);

import { downloads } from "../packages/shared/downloads.ts";
import {
  groups,
  studentGroups,
  matchesType,
  assessmentType,
} from "../packages/shared/navigation.ts";
const play =
  "https://play.google.com/store/apps/details?id=com.acadquest.student";
const ios = "https://testflight.apple.com/join/Example1";
assert.deepEqual(
  downloads().map((x) => x.url),
  [undefined, undefined],
);
assert.deepEqual(
  downloads(ios, play).map((x) => x.url),
  [ios, play],
);
for (const invalid of [
  "javascript:alert(1)",
  "http://example.org/test.apk",
  "https://example.org/app.ipa",
  "https://example.org/demo.aab",
  play + "wrong",
]) {
  assert(downloads(invalid, invalid).every((x) => !x.url));
}
assert(groups.Assessments.includes("Question Banks"));
assert(
  !Object.values(studentGroups)
    .flat()
    .some((name) => String(name) === "Question Banks"),
);
assert(matchesType({}, "Quiz"));
assert(!matchesType({ type: "Exam" }, "Quiz"));
assert(matchesType({ type: "Exam" }, assessmentType("Exam")));

import {
  navigationPage,
  navigationParent,
} from "../apps/mobile/navigation-pages.ts";
import { dashboardLinks } from "../packages/shared/instructor.ts";
import { href, resolvePage } from "../apps/instructor-web/src/routes/routes.ts";

for (const [teacher, path, params, page, group] of [
  [false, "/lesson", {}, "Lessons", "Learning"],
  [false, "/classroom", {}, "Classes", "Learning"],
  [false, "/activity", {}, "Activities", "Learning"],
  [false, "/tasks", { view: "Quizzes" }, "Quizzes", "Assessments"],
  [false, "/quiz", { type: "Exam" }, "Exams", "Assessments"],
  [false, "/reward-details", {}, "Rewards", "Records"],
  [false, "/my-grades", {}, "Grades", "Records"],
  [false, "/personal-information", {}, "Profile", "Profile"],
  [true, "/instructor/analytics", {}, "Analytics", "Records"],
  [
    true,
    "/instructor/assessments",
    { view: "banks" },
    "Question Banks",
    "Assessments",
  ],
  [true, "/teaching-lesson", {}, "Lessons", "Learning"],
  [true, "/teaching-class", { section: "Students" }, "Students", "Records"],
  [true, "/teaching-class", { section: "Attendance" }, "Attendance", "Records"],
  [
    true,
    "/teaching-class",
    { section: "Assessments" },
    "All assessments",
    "Assessments",
  ],
  [true, "/teaching-class", {}, "Classes", "Learning"],
] as const) {
  const selected = navigationPage(path, teacher, params);
  assert.equal(selected, page);
  assert.equal(navigationParent(selected, teacher), group);
}
assert.deepEqual(dashboardLinks(false), [
  "Classes",
  "Question Banks",
  "Analytics",
]);
for (const link of dashboardLinks(true)) {
  assert.equal(resolvePage(href(link, "test").split("?")[0])?.page, link);
}
assert.equal(href("Analytics"), "/analytics");
assert(
  !Object.values(studentGroups)
    .flat()
    .some((name) => String(name) === "Analytics"),
);
