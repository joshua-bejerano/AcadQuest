# Local verification

Type checking, npm ls --all, Vite production build, Expo dependency check, Expo Doctor (20/20) and Metro Android export passed. React was pinned to 19.3.0 on web to match SDK 58 after a duplicate React warning. npm reported three moderate findings in the Expo fingerprint dependency chain. Review npm audit before shipping. No forced downgrade was applied.

Supertest ran two API cycles on a local single-member replica set. Ten accounts joined each class. The tests check enrollment, lesson completion, text grading, stale answer rejection, award count, duplicate finalization, reservation, insufficient funds, consumption and reuse. Restarting mongod exposed stale collection references, fixed by resolving collections on the current connection. Restarting just the member also avoided a replica-set reconfiguration race. Both classrooms remained readable after restart.

Outstanding checks include clean npm ci, live private PDF transfers, offline and expiry behavior, tie and concurrency tests, native builds, actual frontend acceptance runs, accessibility, load and security testing. No adb or local Android SDK was found. GitHub Actions has not run.
