// This file is the "How it works" section at the bottom of the page, for anyone curious.

// points are bullets under the text, and only some boxes have them
const boxes: { name: string; text: string; points?: string[] }[] = [
  {
    name: "Where the numbers come from",
    text: "Miami, Orlando, Chicago, San Francisco and Austin publish their building permit records. I used 654,574 permits issued since 2023, with the day each one was applied for and the day it was approved.",
  },
  {
    name: "How the estimate is made",
    text: "A computer model learned from those permits how the city, the kind of work and the cost change the wait. Newer permits count more, because city offices change over time.",
  },
  {
    name: "What the three dates mean",
    text: "Similar jobs don't all take the same amount of time, so you get three dates instead of one. The later the date, the surer you can be. If you have a deadline, plan around the later ones.",
    points: [
      "Typical: about half of similar jobs were approved by then (50th percentile)",
      "Safer bet: about 8 in 10 were approved by then (80th percentile)",
      "Almost certain: about 9 in 10 were approved by then (90th percentile)",
    ],
  },
  {
    name: "How it was checked",
    text: "I hid the newest 38,556 permits and had the model guess their waits. Its typical guess was about 19% better than just going by what similar permits took lately, and 9 in 10 were approved by the third date.",
  },
  {
    name: "Describing your job",
    text: "You can type what you're doing instead of picking from the lists. An AI reads it, looks at similar past permits from your city, and fills in the form. You check its picks before you get an estimate, and it can only pick answers the site already has. On 51 test questions it picked the right kind of permit 98% of the time. The AI only fills in the form. The days still come from the model.",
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
          <div key={box.name} className="bg-white px-5 py-5">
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
