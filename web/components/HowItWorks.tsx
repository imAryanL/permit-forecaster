// This file is the "How it works" section at the bottom of the page, for anyone curious.

// points are bullets under the text, and only some boxes have them
const boxes: { name: string; text: string; points?: string[] }[] = [
  {
    name: "Where the numbers come from",
    text: "Miami, Orlando, Chicago, San Francisco and Austin publish their building permit records. We used 654,574 permits issued since 2023, with the day each one was applied for and the day it was approved.",
  },
  {
    name: "How the estimate is made",
    text: "A computer model studied those permits and learned how the city, the kind of work and the cost change the wait. Newer permits count more, because city offices change over time.",
  },
  {
    name: "What the three dates mean",
    text: "Jobs like yours don't all take the same time, so you get three dates instead of one. If you have a deadline, plan around the later ones.",
    points: [
      "First date: about half are approved by then (50th percentile)",
      "Second date: about 8 in 10 are approved by then (80th percentile)",
      "Third date: about 9 in 10 are approved by then (90th percentile)",
    ],
  },
  {
    name: "How it was checked",
    text: "We hid the newest 38,556 permits and had the model guess their waits. Its typical estimate was about 19% better than going by what similar permits took lately, and 9 in 10 came in by the third date.",
  },
  {
    name: "What it can't know",
    text: "It never sees your plans, missing paperwork or how busy an office is this week. It also only learned from permits that were approved, so it can't say whether yours will be.",
  },
];

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-6 border-t-2 border-mortar-dark pt-12 pb-16">
      <h2 className="font-heading text-5xl font-bold">How it works</h2>

      {/* the lines between the boxes are the dark background showing through the gaps, like the permit */}
      <dl className="mt-6 grid gap-0.5 border-2 border-ink bg-ink sm:grid-cols-2">
        {boxes.map((box) => (
          // the last box takes the whole row
          <div key={box.name} className="bg-white px-5 py-5 sm:last:col-span-2">
            <dt className="text-xl font-bold">{box.name}</dt>
            <dd className="mt-1.5 max-w-2xl leading-relaxed text-muted">
              {box.text}
              {box.points && (
                <ul className="mt-2 list-disc pl-5">
                  {box.points.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              )}
            </dd>
          </div>
        ))}
      </dl>

      <p className="mt-5">
        Want every score and decision?{" "}
        <a
          className="font-semibold underline"
          href="https://github.com/imAryanL/permit-forecaster/blob/main/RESULTS.md"
        >
          Read the full results
        </a>
      </p>
    </section>
  );
}
