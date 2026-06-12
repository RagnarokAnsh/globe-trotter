import { COUNTRIES, flagUrl, neighborsOf } from "./countries";
import { pick, sample, seededRng, shuffle, type RNG } from "./rng";
import type { Country, Question, QuestionType } from "./types";

// Distractors prefer the same continent (plausible!) and always exclude
// countries that share the answer's field value (e.g. two Euro countries,
// two countries famous for gallo pinto) so there is exactly one right answer.

function distractorCountries(
  subject: Country,
  exclude: (c: Country) => boolean,
  n: number,
  rng: RNG,
): Country[] {
  const ok = (c: Country) => c.code !== subject.code && !exclude(c);
  const sameCont = COUNTRIES.filter((c) => ok(c) && c.continent === subject.continent);
  const rest = COUNTRIES.filter((c) => ok(c) && c.continent !== subject.continent);
  const chosen = sample(sameCont, Math.min(n, sameCont.length), rng);
  if (chosen.length < n) chosen.push(...sample(rest, n - chosen.length, rng));
  return chosen;
}

function build(
  type: QuestionType,
  prompt: string,
  correct: string,
  wrong: string[],
  country: Country,
  rng: RNG,
  image?: string,
): Question {
  const options = shuffle([correct, ...wrong], rng);
  return {
    type,
    prompt,
    image,
    options,
    answer: options.indexOf(correct),
    country,
    fact: country.fact,
  };
}

const GENERATORS: Record<QuestionType, (c: Country, rng: RNG) => Question | null> = {
  flag: (c, rng) => {
    const wrong = distractorCountries(c, () => false, 3, rng).map((x) => x.name);
    return build("flag", "Which country does this flag belong to?", c.name, wrong, c, rng, flagUrl(c.code));
  },
  capital: (c, rng) => {
    const wrong = distractorCountries(c, (x) => x.capital === c.capital, 3, rng).map((x) => x.capital);
    return build("capital", `What is the capital of ${c.name}?`, c.capital, wrong, c, rng);
  },
  capitalReverse: (c, rng) => {
    const wrong = distractorCountries(c, () => false, 3, rng).map((x) => x.name);
    return build("capitalReverse", `${c.capital} is the capital of which country?`, c.name, wrong, c, rng);
  },
  border: (c, rng) => {
    const neighbors = neighborsOf(c);
    if (neighbors.length === 0) return null;
    const answer = pick(neighbors, rng);
    const wrong = distractorCountries(
      c,
      (x) => c.borders.includes(x.code) || x.borders.includes(c.code),
      3,
      rng,
    ).map((x) => x.name);
    return build("border", `Which of these countries shares a border with ${c.name}?`, answer.name, wrong, c, rng);
  },
  currency: (c, rng) => {
    const wrong = distractorCountries(c, (x) => x.currency === c.currency, 3, rng).map((x) => x.currency);
    return build("currency", `Which currency is used in ${c.name}?`, c.currency, wrong, c, rng);
  },
  language: (c, rng) => {
    const wrong = distractorCountries(c, (x) => x.language === c.language, 3, rng).map((x) => x.language);
    return build("language", `Which language is widely spoken in ${c.name}?`, c.language, wrong, c, rng);
  },
  landmark: (c, rng) => {
    const wrong = distractorCountries(c, (x) => x.landmark === c.landmark, 3, rng).map((x) => x.name);
    return build("landmark", `Which country is home to the ${c.landmark}?`, c.name, wrong, c, rng);
  },
  food: (c, rng) => {
    const wrong = distractorCountries(c, (x) => x.food === c.food, 3, rng).map((x) => x.name);
    return build("food", `${c.food} is a beloved dish of which country?`, c.name, wrong, c, rng);
  },
  continent: (c, rng) => {
    const all = ["Africa", "Asia", "Europe", "North America", "South America", "Oceania"];
    const wrong = sample(all.filter((x) => x !== c.continent), 3, rng);
    return build("continent", `${c.name} is located on which continent?`, c.continent, wrong, c, rng);
  },
  population: (c, rng) => {
    // Subject must clearly out-populate the three distractors (≥1.8×).
    const smaller = COUNTRIES.filter((x) => x.code !== c.code && x.pop <= c.pop / 1.8);
    if (smaller.length < 3) return null;
    const wrong = sample(smaller, 3, rng).map((x) => x.name);
    return build("population", "Which of these countries has the largest population?", c.name, wrong, c, rng);
  },
};

const ALL_TYPES: QuestionType[] = [
  "flag", "capital", "capitalReverse", "border", "currency",
  "language", "landmark", "food", "continent", "population",
];

export function questionFor(c: Country, rng: RNG, allowed?: QuestionType[]): Question {
  const types = shuffle(allowed ?? ALL_TYPES, rng);
  for (const t of types) {
    const q = GENERATORS[t](c, rng);
    if (q) return q;
  }
  return GENERATORS.capital(c, rng)!; // capital always succeeds
}

/** A 3-question boarding round about a destination — varied types, no repeats. */
export function roundFor(c: Country, rng: RNG): Question[] {
  const qs: Question[] = [];
  const used = new Set<QuestionType>();
  const tryAdd = (candidates: QuestionType[]) => {
    for (const t of candidates) {
      if (used.has(t)) continue;
      const q = GENERATORS[t](c, rng);
      if (q) {
        qs.push(q);
        used.add(t);
        return;
      }
    }
  };
  const openers = shuffle(["flag", "capital"] as QuestionType[], rng);
  const depth = shuffle(
    ["border", "currency", "language", "landmark", "food", "continent", "population"] as QuestionType[],
    rng,
  );
  tryAdd([openers[0]]);
  tryAdd([openers[1], "capitalReverse"]);
  tryAdd(depth);
  for (let guard = 0; qs.length < 3 && guard < 4; guard++) {
    tryAdd([...depth, "capitalReverse", "capital", "flag"]);
  }
  return qs;
}

/** Random question across the whole atlas, difficulty-capped. */
export function randomQuestion(rng: RNG, maxTier: 1 | 2 | 3, exclude?: Set<string>): Question {
  const pool = COUNTRIES.filter((c) => c.tier <= maxTier && !(exclude?.has(c.code)));
  const c = pick(pool.length ? pool : COUNTRIES, rng);
  return questionFor(c, rng);
}

/** The shared 10-question Daily Challenge for a given date key. */
export function dailyQuestions(seed: string): Question[] {
  const rng = seededRng(`globe-trotter-daily-${seed}`);
  const picks = sample(COUNTRIES, 10, rng);
  return picks.map((c, i) => questionFor(c, rng, i < 4 ? ["flag", "capital", "landmark"] : undefined));
}

/** A scenic route for party mode: one stop per continent-ish, easy tiers first. */
export function partyRoute(seed: string, stops = 6): Country[] {
  const rng = seededRng(`globe-trotter-party-${seed}`);
  const easy = COUNTRIES.filter((c) => c.tier <= 2);
  const byContinent = new Map<string, Country[]>();
  for (const c of shuffle(easy, rng)) {
    const list = byContinent.get(c.continent) ?? [];
    list.push(c);
    byContinent.set(c.continent, list);
  }
  const route: Country[] = [];
  const continents = shuffle([...byContinent.keys()], rng);
  let i = 0;
  while (route.length < stops) {
    const list = byContinent.get(continents[i % continents.length])!;
    const c = list.pop();
    if (c && !route.includes(c)) route.push(c);
    i++;
  }
  return route;
}
