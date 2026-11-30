// This file shows the paper permit that fills in as you answer, and the red stamp at the end.

import { daysText, formatDate, toDate } from "@/lib/dates";
import { cityName, cleanLabel, descriptionLabel, money } from "@/lib/labels";
import { Answers, Days } from "@/lib/types";

export default function Permit({
  answers,
  days,
  applyDone,
  hasDetails,
  hasDescription,
}: {
  answers: Answers;
  days: Days | null;
  applyDone: boolean;
  hasDetails: boolean;
  hasDescription: boolean;
}) {
  // a wide box takes the whole row, the others share a row
  const allBoxes = [
    { name: "City", value: cityName(answers.city), wide: false },
    { name: "Job cost", value: money(answers.cost), wide: false },
    { name: "Kind of work", value: cleanLabel(answers.permitType), wide: true },
    { name: "Details", value: cleanLabel(answers.category), wide: true },
    { name: "Description", value: descriptionLabel(answers.description), wide: true },
    // an empty date means today, so only fill it in once that question is done
    { name: "Applying", value: applyDone ? formatDate(toDate(answers.applyDate)) : "", wide: false },
    { name: "Needed by", value: answers.deadline && formatDate(toDate(answers.deadline)), wide: false },
  ];

  // some permits never ask for details or a description, so leave those boxes out
  const boxes = allBoxes.filter(
    (box) => (box.name !== "Details" || hasDetails) && (box.name !== "Description" || hasDescription),
  );

  return (
    <div className="rotate-1">
      <div className={`bg-white p-6 shadow-xl sm:p-8 ${days ? "animate-thud" : ""}`}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <p className="font-heading text-3xl font-bold whitespace-nowrap sm:text-4xl">Building permit</p>
          <p className="text-sm whitespace-nowrap text-muted sm:text-base">Estimate only</p>
        </div>

        {/* the lines between the boxes are the dark background showing through the gaps */}
        <dl className="mt-3 grid grid-cols-2 gap-0.5 border-2 border-ink bg-ink">
          {boxes.map((box) => (
            <div key={box.name} className={`min-h-16 min-w-0 bg-white px-2.5 py-1 ${box.wide ? "col-span-2" : ""}`}>
              <dt className="text-sm text-muted">{box.name}</dt>
              {/* a new key restarts the writing animation */}
              <dd key={box.value} className="line-clamp-2 animate-write font-typed text-base leading-tight font-bold break-words sm:text-lg">
                {box.value}
              </dd>
            </div>
          ))}

          {/* the last box is for the stamp */}
          <div className="col-span-2 h-36 bg-white px-2.5 py-1">
            <dt className="text-sm text-muted">Typical wait</dt>
            {days && (
              <dd className="mx-auto w-fit animate-stamp border-5 border-brick px-6 py-1.5 font-heading text-5xl font-bold text-brick tabular-nums">
                {daysText(days["50"])}
              </dd>
            )}
          </div>
        </dl>
      </div>
    </div>
  );
}
