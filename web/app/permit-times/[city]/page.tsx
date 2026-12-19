// This file is the city pages, like /permit-times/austin: how long permits really took there.

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import CityLinks from "@/components/CityLinks";
import Header from "@/components/Header";
import { mainButton } from "@/components/buttons";
import cityWaits from "@/lib/cityWaits.json";
import { daysText, formatDate, toDate } from "@/lib/dates";
import { cities, cleanLabel } from "@/lib/labels";
import { cityPath } from "@/lib/site";

type Props = PageProps<"/permit-times/[city]">;

// these pages are built ahead of time, so they load fast without a loading screen
export const instant = false;

// the last part of each address: "austin", "san-francisco"...
export function generateStaticParams() {
  return cities.map((city) => ({ city: city.id.replace("_", "-") }));
}

// Finds the city in the address, or shows the 404 page if there isn't one.
async function getCity(params: Props["params"]) {
  const slug = (await params).city;
  const city = cities.find((c) => c.id.replace("_", "-") === slug);
  if (!city) notFound();
  return { ...city, waits: cityWaits[city.id as keyof typeof cityWaits] };
}

// what Google shows: the title and the text under it
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id, name, waits } = await getCity(params);
  return {
    title: `How long does a building permit take in ${name}?`,
    description: `Half of ${name} permits were approved within ${daysText(waits.all["50"]).toLowerCase()}, and 9 in 10 within ${daysText(waits.all["90"]).toLowerCase()}. See the wait for each type of permit.`,
    alternates: { canonical: cityPath(id) },
  };
}

export default async function CityPage({ params }: Props) {
  const { name, waits } = await getCity(params);
  const slowestFirst = [...waits.types].sort((a, b) => b["50"] - a["50"]);
  const slowest = slowestFirst[0];
  const fastest = slowestFirst[slowestFirst.length - 1];

  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-5 sm:px-8">
      <Header />

      <main className="max-w-3xl flex-1 pt-4 pb-16">
        <h1 className="font-heading text-5xl font-bold text-balance sm:text-6xl">
          How long does a building permit take in {name}?
        </h1>

        <p className="mt-6 text-xl leading-relaxed">
          Half of {name} permits were approved within <strong>{daysText(waits.all["50"]).toLowerCase()}</strong>. 8 in
          10 were approved within {daysText(waits.all["80"]).toLowerCase()}, and 9 in 10 within{" "}
          {daysText(waits.all["90"]).toLowerCase()}.
        </p>
        <p className="mt-4 text-lg leading-relaxed text-muted">
          It depends a lot on the work. {cleanLabel(slowest.type)} permits were the slowest, with a typical wait of{" "}
          {daysText(slowest["50"]).toLowerCase()}. {cleanLabel(fastest.type)} permits were among the fastest,{" "}
          {fastest["50"] === 0 ? "usually approved the same day" : `typically ${daysText(fastest["50"])}`}.
        </p>

        <Link href="/" className={`${mainButton} mt-8 inline-block`}>
          Get an estimate for your job
        </Link>

        <h2 className="mt-12 font-heading text-4xl font-bold">Wait by type of permit</h2>
        <table className="mt-4 w-full border-2 border-ink bg-white text-left">
          <thead>
            <tr className="border-b-2 border-ink">
              <th className="px-3 py-2">Permit</th>
              <th className="px-3 py-2">Typical</th>
              <th className="px-3 py-2">8 in 10 by</th>
              <th className="px-3 py-2">9 in 10 by</th>
            </tr>
          </thead>
          <tbody>
            {waits.types.map((row) => (
              <tr key={row.type} className="border-b border-mortar-dark last:border-0">
                <th className="px-3 py-2 font-semibold">{cleanLabel(row.type)}</th>
                <td className="px-3 py-2 font-bold text-brick">{daysText(row["50"])}</td>
                <td className="px-3 py-2">{daysText(row["80"])}</td>
                <td className="px-3 py-2">{daysText(row["90"])}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <h2 className="mt-12 font-heading text-4xl font-bold">Where these numbers come from</h2>
        <p className="mt-3 text-lg leading-relaxed text-muted">
          They come from {waits.all.permits.toLocaleString("en-US")} permits in {name}&apos;s public records, issued in
          the year up to {formatDate(toDate(waits.lastDay))}. The wait is counted from the day someone applied to the
          day the permit was issued. Permits that were never approved aren&apos;t included, and types with fewer than 50
          permits are left out of the table.
        </p>
      </main>

      <CityLinks />
    </div>
  );
}
