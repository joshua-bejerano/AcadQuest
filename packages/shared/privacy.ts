export const studentDeletion =
  "Student deletion removes your sign-in, enrollment, attendance, completed lessons, submissions and files, assessment answers, grades, merits and reward records from the live service.";
export const instructorDeletion =
  "Instructor deletion removes your sign-in, private drafts and question banks. If you own classrooms, sign-in stops immediately and your school must transfer the classes before deletion finishes. Published materials and other students’ work stay with the classes.";
export const deletionResult = (pending: boolean) =>
  pending
    ? "Your deletion request is pending. All sessions have ended. Contact your school administrator to arrange the classroom transfer and complete deletion."
    : "Your AcadQuest account has been deleted and your sessions have ended.";

export const privacySections = [
  [
    "Information we use",
    "AcadQuest uses your name, email address, password hash, preferences and session identifiers to manage access. Classes store enrollment, attendance, lessons, assessments, submissions, uploaded files, grades and rewards. We use this information to deliver classes, show progress and manage academic records.",
  ],
  [
    "Profiles and messages",
    "Signed-in users can find your name, role, photo, biography and classes you have in common. Your birthday, gender, email, address and contact number are private unless you share them in Privacy. You can hide your profile from search. Signed-in users can send direct messages across roles. We store message history and read status for participants. You can disable read receipts, hide your online status, block people or report abuse. Deleting your account removes your photo and direct conversations for both participants.",
  ],
  [
    "Who can access it",
    "Your instructor can access your classroom records. Students see their own work and information shared with their classes. Ranking displays use anonymous labels for other students. School administrators and the service providers that host the application, database and files process data to operate the service.",
  ],
  [
    "Camera, files and device storage",
    "You can take or select a profile photo. The optional QR scanner reads a classroom invitation from your camera or a selected photo on your device. Only the classroom code is needed to join. Files you attach to lessons or work are uploaded separately. The app remembers your session and classroom preference on your device.",
  ],
  [
    "Retention and deletion",
    "Account data is kept while the account is active. You can delete your account from Profile or use the public deletion form. Legacy file removal runs after the database transaction. Copies may remain in backups until the operator’s backup cycle expires. Deletion cannot remove files already downloaded by others.",
  ],
  [
    "Questions and corrections",
    "Contact your school administrator for corrections, access help, deletion status or details of your school’s record retention and backup schedule.",
  ],
] as const;
