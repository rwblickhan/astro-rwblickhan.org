import { getCollection, type CollectionEntry } from "astro:content";
import type { Collection } from "../content.config";
import { collectionMetadataMap } from "../consts";

export interface PostLink {
  title: string;
  href: string;
}

export interface Neighbors {
  prev?: PostLink;
  next?: PostLink;
}

type Entry = CollectionEntry<Collection>;

const byDateDesc = (date: (e: Entry) => Date) => (a: Entry, b: Entry) =>
  date(b).valueOf() - date(a).valueOf();

// Log IDs look like `books-2025`: a log type followed by a year.
const LOG_ID = /^(.+)-(\d{4})$/;

// Splits a collection into sequences, each sorted newest-first. Previous/next
// links only point within a sequence.
// - Newsletters: one chronological sequence, by publication date.
// - Logs: one sequence per type (books, films, ...), by year, so "Books of
//   2025" sits next to "Books of 2024" rather than an unrelated log.
// - Everything else: one sequence, most recently updated first, matching the
//   index page.
function sequencesFor(collection: Collection, posts: Entry[]): Entry[][] {
  if (collection === "newsletters") {
    return [
      posts.sort(
        byDateDesc(
          (e) => (e as CollectionEntry<"newsletters">).data.publicationDate,
        ),
      ),
    ];
  }
  if (collection === "logs") {
    const byType = new Map<string, Entry[]>();
    for (const post of posts) {
      // Logs without a `type-year` ID stand alone (no neighbors).
      const type = post.id.match(LOG_ID)?.[1] ?? post.id;
      byType.set(type, [...(byType.get(type) ?? []), post]);
    }
    const year = (e: Entry) => Number(e.id.match(LOG_ID)?.[2] ?? 0);
    return [...byType.values()].map((group) =>
      group.sort((a, b) => year(b) - year(a)),
    );
  }
  return [posts.sort(byDateDesc((e) => e.data.lastUpdatedDate))];
}

const toLink = (collection: Collection, post: Entry | undefined) =>
  post && {
    title: post.data.title,
    href: `${collectionMetadataMap.get(collection)?.slug}/${post.id}`,
  };

// Builds getStaticPaths entries with each post's neighbors attached. The
// cacheKey includes neighbor digests so incremental builds re-render a page
// when an adjacent post is added, removed, or retitled.
export async function getPathsWithNeighbors<C extends Collection>(
  collection: C,
) {
  const sequences = sequencesFor(
    collection,
    (await getCollection(collection)) as Entry[],
  ) as CollectionEntry<C>[][];

  return sequences.flatMap((posts) =>
    posts.map((post, i) => {
      // List is newest-first, so the "previous" (older) post is at i + 1.
      const older = posts[i + 1];
      const newer = posts[i - 1];
      return {
        params: { id: post.id },
        props: {
          post,
          neighbors: {
            prev: toLink(collection, older),
            next: toLink(collection, newer),
          } satisfies Neighbors,
        },
        cacheKey: [post.digest, older?.digest, newer?.digest].join(":"),
      };
    }),
  );
}
