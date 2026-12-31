export const genders = [
  "Female",
  "Male",
  "Non-binary",
  "Other",
  "Prefer not to say",
] as const;
export const sensitiveFields = [
  "birthday",
  "gender",
  "address",
  "contactNumber",
  "email",
] as const;
export const defaults = {
  readReceipts: true,
  online: false,
  discoverable: true,
  birthday: false,
  gender: false,
  email: false,
  contactNumber: false,
  address: false,
  previews: false,
  messageNotifications: true,
  notificationSound:true,notificationHaptics:true,
  classNotifications: true,
};
export type Preferences = typeof defaults;
export function roleOf(user: Person) {
  return user.admin ? "Administrator" : user.teacher ? "Instructor" : "Student";
}
export type PersonalDetails = {
  institution?: string;
  department?: string;
  program?: string;
  yearLevel?: string;
  birthday?: string;
  gender?: (typeof genders)[number] | "";
  address?: string;
  contactNumber?: string;
  bio?: string;
};
export type Person = {
  id: string;
  name: string;
  teacher: boolean;
  admin?: boolean;
  institution?: string;
  online?: boolean;
  photo?: string;
};
export type DirectoryUser = Person & { shared: number; canMessage: boolean };
export type PublicProfile = DirectoryUser &
  PersonalDetails & {
    email?: string;
    joined?: string;
    verified?:boolean;profileKey: string;
    stats: { label: string; value: number }[];
    classes: string[];
    lessons: number;
    awards: number;
  };
export type DirectMessage = {
  id: string;
  sender: string;
  text: string;
  time: number;
  sequence: number;
};
export type Conversation = {
  peer: Person;
  latest: DirectMessage;
  unread: number;
  acknowledge: boolean;
  readThrough: number;
  deliveredThrough: number;
};
export type HistoryPage = {
  peer: Person;
  items: DirectMessage[];
  more: boolean;
  readThrough: number;
  deliveredThrough: number;
};
export function validPhone(value: string) {
  const digits = value.replace(/[ ()-]/g, "");
  return (
    /^\+?\d{7,15}$/.test(digits) &&
    !/^\+?0+$/.test(digits) &&
    (!digits.startsWith("+") || digits[1] !== "0")
  );
}
export function dateString(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}
