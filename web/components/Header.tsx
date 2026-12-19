// This file is the top of every page: the logo and the "How it works" link.

import Link from "next/link";

export default function Header() {
  return (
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
      <Link href="/#how-it-works" className="ml-auto py-2 text-right font-semibold underline-offset-4 hover:underline">
        How it works
      </Link>
    </header>
  );
}
