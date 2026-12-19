// This file is the list of links to the city pages, shown at the bottom of every page.

import Link from "next/link";
import { cities } from "@/lib/labels";
import { cityPath } from "@/lib/site";

export default function CityLinks() {
  return (
    <nav aria-label="Permit times by city" className="border-t-2 border-mortar-dark py-8">
      <h2 className="font-heading text-2xl font-bold">Permit times by city</h2>
      <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-2">
        {cities.map((city) => (
          <li key={city.id}>
            <Link href={cityPath(city.id)} className="font-semibold underline">
              {city.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
