// This file defines the shapes of the data that the other files share.

// Every answer is text. An empty string means it hasn't been answered, or was skipped.
export type Answers = {
  city: string;
  permitType: string;
  category: string;
  cost: string;
  description: string;
  applyDate: string;
  deadline: string;
};

// Each question is named after the answer it fills in.
export type Step = keyof Answers;

// Everything the page can show: a question, the two "describe your job" screens, or the result.
// describe and confirm aren't questions, so they don't get a brick.
export type Screen = Step | "describe" | "confirm" | "result";

// What /describe sends back. An empty permit_type or null means the AI couldn't tell.
export type Guess = { permit_type: string; work_category: string | null; cost: number | null };

// What /forecast sends back: days at the 50th, 80th and 90th percentile,
// and notes about why the forecast is rougher than usual (often none).
export type Days = { "50": number; "80": number; "90": number; notes: string[] };
