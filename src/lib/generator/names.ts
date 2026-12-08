import {
  FLOWER_NAMES,
  FEMALE_NAMES,
  FRUIT_NAMES,
  LAST_NAMES,
  MALE_NAMES,
  NONBINARY_NAMES,
} from "./pools";
import type { DataLanguage, SyntheticNameStyle } from "./types";
import { pick } from "./random";

type Gender = "female" | "male" | "nonbinary";

export function makePersonName(
  rng: () => number,
  gender: Gender,
  language: DataLanguage,
  style: SyntheticNameStyle,
) {
  if (style === "fruit-flower") {
    return { first: pick(rng, FRUIT_NAMES[language]), last: pick(rng, FLOWER_NAMES[language]) };
  }

  const first =
    gender === "female"
      ? pick(rng, FEMALE_NAMES)
      : gender === "male"
        ? pick(rng, MALE_NAMES)
        : pick(rng, NONBINARY_NAMES);
  return { first, last: pick(rng, LAST_NAMES) };
}
