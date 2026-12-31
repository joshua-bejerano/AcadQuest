import { Image } from "react-native";

const clay = {
  chat: require("../assets/clay/chat.png"),
  target: require("../assets/clay/target.png"),
  home: require("../assets/clay/home.png"),
  school: require("../assets/clay/school.png"),
  lesson: require("../assets/clay/lesson.png"),
  quiz: require("../assets/clay/quiz.png"),
  calendar: require("../assets/clay/calendar.png"),
  cap: require("../assets/clay/cap.png"),
  gift: require("../assets/clay/gift.png"),
  coin: require("../assets/clay/coin.png"),
  profile: require("../assets/clay/profile.png"),
  laptop: require("../assets/clay/laptop.png"),
  books: require("../assets/clay/books.png"),
  pencil: require("../assets/clay/pencil.png"),
  notebook: require("../assets/clay/notebook.png"),
  trophy: require("../assets/clay/trophy.png"),
  diploma: require("../assets/clay/diploma.png"),
  star: require("../assets/clay/star.png"),
  globe: require("../assets/clay/globe.png"),
  microscope: require("../assets/clay/microscope.png"),
  palette: require("../assets/clay/palette.png"),
  calculator: require("../assets/clay/calculator.png"),
  bell: require("../assets/clay/bell.png"),
  students: require("../assets/clay/students.png"),
  chart: require("../assets/clay/chart.png"),
  apple: require("../assets/clay/apple.png"),
  folder: require("../assets/clay/folder.png"),
} as const;
export type Illustration = keyof typeof clay;
const destinations: [RegExp, Illustration][] = [
  [/dashboard|home/i, "home"],
  [/profile|personal/i, "profile"],
  [/student|instructor|people|join requests/i, "students"],
  [/schedule|calendar|attendance|upcoming|deadline/i, "calendar"],
  [/class|school/i, "school"],
  [/lesson|learning|library/i, "lesson"],
  [/activit|notebook|submission/i, "notebook"],
  [/bank|material|empty/i, "folder"],
  [/question|quiz|assess|exam|task|review/i, "quiz"],
  [/grade|record/i, "cap"],
  [/reward|gift|redeem|redemption|voucher/i, "gift"],
  [/point|merit/i, "coin"],
  [/progress|analytic/i, "chart"],
  [/alert|notif/i, "bell"],
];
export function category(name: string): Illustration {
  return destinations.find(([test]) => test.test(name))?.[1] ?? "books";
}
export function Clay({
  name,
  size,
}: {
  name: Illustration;
  size: number | "100%";
}) {
  return (
    <Image
      accessible={false}
      source={clay[name]}
      resizeMode="contain"
      style={{ width: size, height: size }}
    />
  );
}
export function Category({ name, size = 44 }: { name: string; size?: number }) {
  return <Clay name={category(name)} size={size} />;
}
