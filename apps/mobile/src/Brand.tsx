import { useContext } from "react";
import { SvgXml } from "react-native-svg";
import { ThemeMode } from "../palette";
import { logoSvg } from "./cogni";

const marks = {
  light: logoSvg("mark", "light"),
  dark: logoSvg("mark", "dark"),
};
const logos = {
  light: logoSvg("logo", "light"),
  dark: logoSvg("logo", "dark"),
};
export function BrandMark({ size = 32 }: { size?: number }) {
  return (
    <SvgXml
      xml={marks[useContext(ThemeMode)]}
      width={size}
      height={size}
      accessible={false}
    />
  );
}
export function Wordmark({ size = 32 }: { size?: number }) {
  return (
    <SvgXml
      xml={logos[useContext(ThemeMode)]}
      height={size}
      width={(size * 659) / 164}
      accessible
      accessibilityLabel="Cogni"
    />
  );
}
