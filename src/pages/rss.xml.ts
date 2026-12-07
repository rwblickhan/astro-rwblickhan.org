import rss, { type RSSFeedItem } from "@astrojs/rss";
import { getCollection } from "astro:content";
import { SITE_TITLE, SITE_DESCRIPTION } from "../consts";
import { collectionMetadataMap } from "../consts";
import sanitizeHtml from "sanitize-html";
import { markdownToHtml } from "satteri";
import { getImage } from "astro:assets";
import type { APIContext, ImageMetadata } from "astro";

const images = import.meta.glob<{ default: ImageMetadata }>(
  "../assets/**/*.{jpg,jpeg,png,gif,webp}",
);

const MAX_FEED_IMAGE_WIDTH = 1280;

// Feed readers often don't resolve relative URLs, so rewrite them as absolute
// URLs relative to the post's own URL (handles "/path", "../x", and "#frag").
function absolutize(attribute: string, base: URL): sanitizeHtml.Transformer {
  return (tagName, attribs) => {
    const value = attribs[attribute];
    if (value) {
      try {
        attribs[attribute] = new URL(value, base).href;
      } catch {
        // Leave unparseable URLs untouched
      }
    }
    return { tagName, attribs };
  };
}

async function renderForFeed(body: string, site: URL, postUrl: URL) {
  let { html } = markdownToHtml(body, { features: { math: false } });
  const sources = new Set(
    [...html.matchAll(/<img src="((?:\.\.\/+)+assets\/[^"]+)"/g)].map((match) => match[1]),
  );
  for (const src of sources) {
    const load = images[decodeURI(src).replace(/\/+/g, "/").replace(/^(\.\.\/)+/, "../")];
    if (!load) {
      console.warn(`RSS: could not resolve image ${src}`);
      continue;
    }
    const image = (await load()).default;
    const { src: built } = await getImage({
      src: image,
      width: Math.min(image.width, MAX_FEED_IMAGE_WIDTH),
    });
    html = html.replaceAll(`"${src}"`, `"${new URL(built, site)}"`);
  }
  return sanitizeHtml(html, {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat(["img"]),
    allowedAttributes: {
      ...sanitizeHtml.defaults.allowedAttributes,
      img: ["src", "alt", "width", "height"],
      li: ["id"],
      a: ["href", "id"],
    },
    transformTags: {
      a: absolutize("href", postUrl),
      img: absolutize("src", postUrl),
    },
  });
}

export async function GET(context: APIContext) {
  const site = context.site ?? new URL("https://rwblickhan.org");
  const items: RSSFeedItem[] = [];
  for (const [collection, metadata] of collectionMetadataMap.entries()) {
    if (!metadata.isInRSSFeed) {
      continue;
    }

    const posts = await getCollection(collection);
    for (const post of posts) {
      if (post.body === undefined) {
        console.log(`Skipping ${post.id} because it has no body`);
        continue;
      }
      // Prefer the original publication date so edits to old posts don't
      // resurface them at the top of feed readers.
      const pubDate =
        "publicationDate" in post.data
          ? post.data.publicationDate
          : post.data.lastUpdatedDate;
      const link = `${metadata.slug}/${post.id}/`;
      items.push({
        title: post.data.title,
        pubDate,
        content: await renderForFeed(post.body, site, new URL(link, site)),
        link,
      });
    }
  }
  items.sort(
    (a, b) => (b.pubDate?.valueOf() ?? 0) - (a.pubDate?.valueOf() ?? 0),
  );
  return rss({
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    stylesheet: "pretty-feed-v3.xsl",
    site,
    items,
  });
}
