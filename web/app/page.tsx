// This file is the home page: the header, the planner, how it works, and the footer.

import CityLinks from "@/components/CityLinks";
import Header from "@/components/Header";
import HowItWorks from "@/components/HowItWorks";
import Planner from "@/components/Planner";

export default function Home() {
  return (
    // overflow-x-clip hides the part of a question that slides in from off the page
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col overflow-x-clip px-5 sm:px-8">
      <Header />

      <main className="flex-1 pt-4 pb-16">
        <h1 className="max-w-xl text-xl font-medium text-muted">
          See how long your building permit will take. Built and tested on 654,574 real permits
          from 5 cities.
        </h1>
        <Planner />
      </main>

      <HowItWorks />

      <CityLinks />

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
