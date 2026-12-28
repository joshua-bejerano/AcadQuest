export const subjects = [
  [
    /python|javascript|coding|programming|computer|algorithm|software|web dev|information tech|database|digital|system|network|robot/i,
    "laptop",
  ],
  [
    /biolog|physics|chemist|science|cells?|genetic|atom|laboratory|ecolog/i,
    "microscope",
  ],
  [/\barts?\b|colou?r|perspective|design|typography|drawing|paint/i, "palette"],
  [
    /math|calculus|algebra|geometry|number|arithmetic|fraction|equation/i,
    "calculator",
  ],
  [/econom|statistic|finance|data analy|business|accounting/i, "chart"],
  [/geograph|history|world|social studies|culture|earth/i, "globe"],
  [/writing|essay|composition|grammar/i, "pencil"],
  [/reading|english|literature|language|filipino/i, "books"],
] as const;
