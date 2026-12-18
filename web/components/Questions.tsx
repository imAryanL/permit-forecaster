// This file has the question types: pick a choice, cost, date, and the "describe your job" text box.

"use client";

import { useState } from "react";
import { money } from "@/lib/labels";

const block =
  "cursor-pointer rounded-xs border-b-4 border-mortar-dark bg-white font-semibold transition hover:border-brick active:translate-y-1 active:border-b-0 disabled:opacity-60";

export const mainButton =
  "cursor-pointer rounded-xs border-b-4 border-brick-dark bg-brick px-7 py-3.5 text-lg font-bold text-white transition hover:brightness-110 active:translate-y-1 active:border-b-0 disabled:opacity-60";

const skipButton = "cursor-pointer px-3 py-3 font-semibold text-muted underline disabled:opacity-60";

const textBox = "w-full rounded-xs bg-white px-5 py-4 text-xl";

type Choice = { value: string; label: string };

// Pick one block from a list. Long lists start with the first 10.
// skipText is only for questions that can be skipped.
export function ChoiceQuestion({
  choices,
  saved,
  disabled,
  onAnswer,
  skipText,
}: {
  choices: Choice[];
  saved: string;
  disabled: boolean;
  onAnswer: (value: string) => void;
  skipText?: string;
}) {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? choices : choices.slice(0, 10);

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        {visible.map((choice) => (
          <button
            key={choice.value}
            disabled={disabled}
            onClick={() => onAnswer(choice.value)}
            aria-pressed={choice.value === saved}
            className={`${block} ${choice.value === saved ? "outline-3 outline-brick" : ""} min-h-16 px-5 py-3 text-left text-xl leading-tight`}
          >
            {choice.label}
          </button>
        ))}
      </div>
      {choices.length > 10 && (
        <button onClick={() => setShowAll(!showAll)} className={`${skipButton} mt-2`}>
          {showAll ? "Show fewer" : `Show all ${choices.length}`}
        </button>
      )}
      {skipText && (
        <button disabled={disabled} onClick={() => onAnswer("")} className={`${skipButton} mt-2`}>
          {skipText}
        </button>
      )}
    </>
  );
}

type InputProps = {
  saved: string;
  disabled: boolean;
  onAnswer: (value: string) => void;
};

// A big dollar amount. The slider goes from $1,000 to about $2 million,
// and each step multiplies the cost, so small jobs get as much room as big ones.
export function CostQuestion({ saved, disabled, onAnswer }: InputProps) {
  const [cost, setCost] = useState(saved || "15000");

  function moveSlider(position: number) {
    const amount = 10 ** position;
    const rounded = Number(amount.toPrecision(2));
    setCost(String(rounded));
  }

  const valid = Number(cost) > 0;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onAnswer(cost);
      }}
    >
      <p className="font-heading text-7xl font-bold tabular-nums sm:text-8xl">
        {valid ? money(cost) : "$0"}
      </p>
      <input
        type="range"
        min="3"
        max="6.3"
        step="0.05"
        value={valid ? Math.log10(Number(cost)) : 3}
        onChange={(e) => moveSlider(Number(e.target.value))}
        aria-label="Job cost slider"
        className="mt-6 w-full cursor-pointer accent-brick"
      />
      <label className="mt-5 block font-medium text-muted">
        Or type the amount
        <input
          type="number"
          min="1"
          value={cost}
          onChange={(e) => setCost(e.target.value)}
          className={`${textBox} mt-2 text-ink`}
        />
      </label>
      <Buttons disabled={disabled || !valid} skipDisabled={disabled} onSkip={() => onAnswer("")} skipText="I don't know yet" />
    </form>
  );
}

// min is the earliest date allowed. The browser shows a message for an earlier one.
export function DateQuestion({
  saved,
  disabled,
  onAnswer,
  label,
  skipText,
  min,
}: InputProps & { label: string; skipText: string; min: string }) {
  const [date, setDate] = useState(saved);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onAnswer(date);
      }}
    >
      <input
        type="date"
        min={min}
        value={date}
        onChange={(e) => setDate(e.target.value)}
        aria-label={label}
        className={textBox}
      />
      <Buttons disabled={disabled || date === ""} skipDisabled={disabled} onSkip={() => onAnswer("")} skipText={skipText} />
    </form>
  );
}

// Type the job in your own words. The AI fills in the answers it can tell.
// 3 to 200 characters, the same limits as the server.
export function DescribeQuestion({ disabled, onAnswer, onSkip }: Omit<InputProps, "saved"> & { onSkip: () => void }) {
  const [text, setText] = useState("");

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onAnswer(text.trim());
      }}
    >
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={200}
        rows={3}
        placeholder="Replacing my old AC, about $8k"
        aria-label="Describe your job"
        className={`${textBox} resize-none`}
      />
      <p className="mt-2 text-sm text-muted">
        An AI reads this to fill in the form. Don&apos;t include names or addresses.
      </p>
      {/* shows while the AI reads the text, usually 1 to 3 seconds */}
      {disabled && <p className="mt-2 font-semibold">Hold on a second...</p>}
      <Buttons
        disabled={disabled || text.trim().length < 3}
        skipDisabled={disabled}
        onSkip={onSkip}
        skipText="Skip and pick from a list"
      />
    </form>
  );
}

function Buttons({
  disabled,
  skipDisabled,
  onSkip,
  skipText,
}: {
  disabled: boolean;
  skipDisabled: boolean;
  onSkip: () => void;
  skipText: string;
}) {
  return (
    <div className="mt-6 flex flex-wrap items-center gap-3">
      <button type="submit" disabled={disabled} className={mainButton}>
        Continue
      </button>
      <button type="button" disabled={skipDisabled} onClick={onSkip} className={skipButton}>
        {skipText}
      </button>
    </div>
  );
}
