import type { Collection } from "./content.config";

export const SITE_TITLE = "R. W. Blickhan";
export const SITE_DESCRIPTION = "The personal site of R.W. Blickhan";

export interface SiteSection {
  title: string;
  href: string;
  description: string;
}

// Top-level site sections, used by the map modal and the /map page.
export const SITE_SECTIONS: SiteSection[] = [
  {
    title: "Evergreen",
    href: "/evergreen",
    description: "Occasionally-updated lists and living documents.",
  },
  {
    title: "Newsletters",
    href: "/newsletters",
    description: "Off-the-cuff, informal essays sent on a regular basis.",
  },
  {
    title: "Creative Writing",
    href: "/creativewriting",
    description: "Short stories and poetry.",
  },
  {
    title: "Logs",
    href: "/logs",
    description: "I log everything I read, watch, play, and listen to.",
  },
  { title: "Gallery", href: "/gallery", description: "Photography." },
];

export const sectionDescription = (href: string): string =>
  SITE_SECTIONS.find((s) => s.href === href)!.description;

export const COFFEE_CUPS_PAGE = {
  title: "Coffee Cups",
  href: "/evergreen/coffeecups",
  description: "Celebrating the art of coffee cups",
  lastUpdatedDate: new Date("2027-01-01"),
};

export interface CollectionMetadata {
  title: string;
  slug: string;
  isInRSSFeed: boolean;
}

export const collectionMetadataMap: Map<Collection, CollectionMetadata> = new Map([
  [
    "creativeWriting",
    {
      title: "Creative Writing",
      slug: "/creativewriting",
      isInRSSFeed: true,
    },
  ],
  ["evergreen", { title: "Evergreen", slug: "/evergreen", isInRSSFeed: true }],
  [
    "newsletters",
    {
      title: "Newsletters",
      slug: "/newsletters",
      isInRSSFeed: true,
    },
  ],
  ["logs", { title: "Logs", slug: "/logs", isInRSSFeed: false }],
]);
