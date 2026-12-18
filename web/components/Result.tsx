// This file shows the final forecast: three dates, their bars, and the deadline check.

"use client";

import { useEffect, useState } from "react";
import { mainButton } from "@/components/Questions";
import { addDays, checkDeadline, daysText, formatDate, toDate } from "@/lib/dates";
import { Answers, Days } from "@/lib/types";

// Counts up from 0 to the number of days in about a second.
function CountUp({ days }: { days: number }) {
  const [shown, setShown] = useState(0);

  useEffect(() => {
    let frame = 0;
    const timer = setInterval(() => {
      frame = frame + 1;
      setShown(Math.round((days * frame) / 25));
      if (frame === 25) clearInterval(timer);
    }, 40);
    return () => clearInterval(timer);
  }, [days]);

  return (
    <span className="tabular-nums">
      {/* start at 1 so it doesn't say "Same day" while counting */}
      {daysText(days === 0 ? 0 : Math.max(shown, 1))}
    </span>
  );
}

export default function Result({ answers, days, onRestart }: { answers: Answers; days: Days; onRestart: () => void }) {
  const start = toDate(answers.applyDate);

  // later dates are safer bets: more of the similar past permits were approved by then
  const rows = [
    {
      days: days["50"],
      label: "Typical",
      note: "About a 50% chance: half of similar jobs were approved by then.",
      color: "bg-brick",
    },
    {
      days: days["80"],
      label: "Safer bet",
      note: "About an 80% chance: 8 in 10 similar jobs were approved by then.",
      color: "bg-brick-dark",
    },
    {
      days: days["90"],
      label: "Almost certain",
      note: "About a 90% chance. Plan around this one if you have a hard deadline.",
      color: "bg-ink",
    },
  ];

  // the longest bar is the slow case, and the others are drawn against it
  const longest = Math.max(days["90"], 1);

  return (
    <div>
      <p className="text-lg font-semibold">
        {answers.applyDate ? `If you apply on ${formatDate(start)}` : "If you apply today"}
      </p>
      <p className="mt-1 text-lg text-muted">
        Permits like yours don&apos;t all take the same time, so here are 3 dates to plan around.
      </p>

      <ul className="mt-5 flex flex-col gap-7">
        {rows.map((row) => (
          <li key={row.label}>
            <p className="text-sm font-bold tracking-wide text-muted uppercase">{row.label}</p>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <span className="font-heading text-4xl font-bold sm:text-5xl">
                {formatDate(addDays(start, row.days))}
              </span>
              <span className="text-lg font-semibold">
                <CountUp days={row.days} />
              </span>
            </div>
            <div
              className={`mt-2 h-4 animate-write rounded-xs ${row.color}`}
              style={{ width: `${Math.max((row.days / longest) * 100, 2)}%` }}
            />
            <p className="mt-2 text-muted">{row.note}</p>
          </li>
        ))}
      </ul>

      {answers.deadline && (
        <p className="mt-7 rounded-xs bg-white px-5 py-4">
          <strong>Your {formatDate(toDate(answers.deadline))} deadline:</strong>{" "}
          {checkDeadline(answers.deadline, answers.applyDate, days)}
        </p>
      )}

      {days.notes.length > 0 && (
        <div className="mt-7">
          <p className="font-semibold">This is a rougher estimate than usual:</p>
          <ul className="mt-1 list-disc pl-5">
            {days.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
        <button onClick={onRestart} className={mainButton}>
          Check another permit
        </button>
        <p className="text-muted">Or click a brick to change an answer.</p>
      </div>
    </div>
  );
}
