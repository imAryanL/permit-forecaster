// This file is the home page: the header, the planner, how it works, and the footer.

import HowItWorks from "@/components/HowItWorks";
import Planner from "@/components/Planner";

export default function Home() {
  return (
    // overflow-x-clip hides the part of a question that slides in from off the page
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col overflow-x-clip px-5 sm:px-8">
      <header className="flex items-center gap-2.5 py-6">
        {/* the logo goes home. A plain <a>, not Next's <Link>, so the page fully reloads
            and every answer is cleared, which starts the form over */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="flex items-center gap-2.5" aria-label="brickpermit home, start over">
          {/* the same drawing as icon.svg, which is the tab icon */}
          <svg viewBox="0 0 32 32" className="h-9 w-9" aria-hidden="true">
            <g transform="rotate(-9 16 16)">
              <path d="M2 6h28v20H2z" fill="#7c1a14" />
              <path d="M2 6h28v16H2z" fill="#b3261e" />
              {/* two brick holes, with a clock in the middle */}
              <circle cx="6.3" cy="14" r="2.4" fill="#7c1a14" />
              <circle cx="25.7" cy="14" r="2.4" fill="#7c1a14" />
              <circle cx="16" cy="14" r="5.8" fill="#fff" />
              <path d="M16 10v4l2.8 2" fill="none" stroke="#7c1a14" strokeWidth="2" />
            </g>
          </svg>
          <span className="font-logo text-3xl font-bold">brickpermit</span>
        </a>
        <a href="#how-it-works" className="ml-auto py-2 text-right font-semibold underline-offset-4 hover:underline">
          How it works
        </a>
      </header>

      <main className="flex-1 pt-4 pb-16">
        <h1 className="max-w-xl text-xl font-medium text-muted">
          See how long your building permit will take. Built and tested on 654,574 real permits
          from 5 cities.
        </h1>
        <Planner />
      </main>

      <HowItWorks />

      <footer className="flex flex-wrap justify-between gap-3 py-6 text-sm text-muted">
        <p>Estimates only. Your city can move faster or slower.</p>
        <p>No account needed.</p>
        <p>
          Built by Aryan Lakhani.{" "}
          <a className="underline" href="https://github.com/imAryanL/permit-forecaster">
            See the code on GitHub
          </a>
        </p>
      </footer>
    </div>
  );
}
