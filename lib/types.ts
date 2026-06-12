export type Continent =
  | "Africa"
  | "Asia"
  | "Europe"
  | "North America"
  | "South America"
  | "Oceania";

export interface Country {
  code: string; // ISO 3166-1 alpha-2
  name: string;
  capital: string;
  continent: Continent;
  lat: number;
  lng: number;
  currency: string;
  language: string;
  borders: string[]; // ISO2 codes (may include countries outside the dataset)
  landmark: string;
  food: string;
  fact: string;
  pop: number; // population in millions (approx.)
  tier: 1 | 2 | 3; // 1 = well known … 3 = deep cut
}

export type QuestionType =
  | "flag"
  | "capital"
  | "capitalReverse"
  | "border"
  | "currency"
  | "language"
  | "landmark"
  | "food"
  | "continent"
  | "population";

export interface Question {
  type: QuestionType;
  prompt: string;
  /** flag image url when type === "flag" */
  image?: string;
  options: string[];
  answer: number; // index into options
  country: Country; // subject country (used for facts / stamps)
  fact: string;
}

export type GameMode = "tour" | "time" | "survival" | "daily" | "party";

export interface Arc {
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
  color: string;
}

export interface PartyPlayer {
  name: string;
  emoji: string;
  color: string;
  progress: number; // index into route
  score: number;
  streak: number;
}
