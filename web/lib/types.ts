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

// What /forecast sends back: days at the 50th, 80th and 90th percentile,
// and notes about why the forecast is rougher than usual (often none).
export type Days = { "50": number; "80": number; "90": number; notes: string[] };
