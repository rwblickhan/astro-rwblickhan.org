#!/usr/bin/env node
// Keeps committed source images to a sane size.
//
//   node scripts/optimize-images.mjs [--check] FILE...
//   node scripts/optimize-images.mjs --stdin [PATH] < in > out
//
// An image is "too large" if its long edge exceeds MAX_EDGE or the file is
// bigger than MAX_BYTES. Too-large images are resized to fit MAX_EDGE and
// re-encoded (stripping EXIF/GPS metadata, after applying EXIF orientation).
// Images that aren't too large are left byte-for-byte unchanged.
//
// Modes:
//   FILE...          Optimize files in place (used by hk's fix steps).
//   --check FILE...  Only report too-large files (used by `hk check` and CI).
//   --stdin [PATH]   Read one image on stdin, write the result to stdout (used
//                    by `jj fix`). PATH is only used in log messages.
//
// Exits non-zero if any image is (still) too large, so a PNG photo that can't be
// compressed enough gets flagged until it's converted to JPEG by hand.
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const MAX_EDGE = 2560;
const MAX_BYTES = 2 * 1024 * 1024;
const RASTER = /\.(jpe?g|png|webp)$/i;

const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

async function inspect(buffer) {
  const { width = 0, height = 0, format, orientation } = await sharp(buffer).metadata();
  // EXIF orientations 5–8 swap width and height.
  const [w, h] = orientation >= 5 ? [height, width] : [width, height];
  const size = buffer.length;
  const tooLarge = Math.max(w, h) > MAX_EDGE || size > MAX_BYTES;
  return { w, h, format, size, tooLarge };
}

async function encode(buffer, format) {
  let pipeline = sharp(buffer).rotate().resize({
    width: MAX_EDGE,
    height: MAX_EDGE,
    fit: "inside",
    withoutEnlargement: true,
  });
  if (format === "png") pipeline = pipeline.png({ compressionLevel: 9, effort: 10 });
  else if (format === "webp") pipeline = pipeline.webp({ quality: 85 });
  else pipeline = pipeline.jpeg({ quality: 85, mozjpeg: true });
  return pipeline.toBuffer();
}

// Returns { output, ok }: the (possibly unchanged) image and whether it now
// fits within the limits. Logs to stderr so stdout stays clean for --stdin.
async function optimize(input, name) {
  const before = await inspect(input);
  if (!before.tooLarge) return { output: input, ok: true };

  const desc = `${name} (${before.w}×${before.h}, ${mb(before.size)})`;
  const encoded = await encode(input, before.format);
  // Keep the original if re-encoding didn't help and no resize was needed.
  const output =
    encoded.length < before.size || Math.max(before.w, before.h) > MAX_EDGE ? encoded : input;

  const after = await inspect(output);
  console.error(`Optimized: ${desc} → ${after.w}×${after.h}, ${mb(after.size)}`);
  if (after.tooLarge) {
    console.error(
      `  Still over ${mb(MAX_BYTES)}. If this is a photo saved as ${after.format}, convert it to JPEG.`,
    );
  }
  return { output, ok: !after.tooLarge };
}

const args = process.argv.slice(2);

if (args.includes("--stdin")) {
  const name = args.find((a) => !a.startsWith("--")) ?? "<stdin>";
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const { output, ok } = await optimize(Buffer.concat(chunks), name);
  process.stdout.write(output);
  // Always exit 0, even if still too large: the output is still an improvement,
  // and `jj fix` discards a tool's output when it exits non-zero. The warning
  // above (and `hk check`) flags anything that still needs converting by hand.
  void ok;
} else {
  const check = args.includes("--check");
  // Skip deleted files, which hooks and `git ls-files` may still list.
  const files = args.filter((a) => !a.startsWith("--") && RASTER.test(a) && existsSync(a));

  let failed = 0;
  for (const file of files) {
    const input = await readFile(file);
    if (check) {
      const { w, h, size, tooLarge } = await inspect(input);
      if (tooLarge) {
        console.error(`Too large: ${file} (${w}×${h}, ${mb(size)})`);
        failed++;
      }
      continue;
    }
    const { output, ok } = await optimize(input, file);
    if (output !== input) await writeFile(file, output);
    if (!ok) failed++;
  }
  process.exitCode = failed ? 1 : 0;
}
