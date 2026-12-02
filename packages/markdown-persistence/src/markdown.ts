import { ASSET_TYPES, type Asset } from "core";
import { parse, stringify } from "yaml";

const FRONTMATTER = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/;

/** Writes an asset as Markdown: id, type and name first in the frontmatter, the description as body. */
export function toMarkdown(asset: Asset): string {
  const { description, id, type, name, ...attributes } = asset;
  const body = description ? `\n${description.trim()}\n` : "";
  return `---\n${stringify({ id, type, name, ...attributes })}---\n${body}`;
}

/** Reads an asset written by toMarkdown. Throws if the frontmatter is missing or incomplete. */
export function fromMarkdown(markdown: string): Asset {
  const match = FRONTMATTER.exec(markdown);
  if (!match) {
    throw new Error("Markdown has no frontmatter");
  }
  const attributes = parse(match[1]!) as Omit<Asset, "description">;
  if (typeof attributes?.id !== "string" || !ASSET_TYPES.includes(attributes.type) || typeof attributes.name !== "string") {
    throw new Error("Frontmatter needs an id, a known type and a name");
  }
  const description = match[2]!.trim();
  // Files written before the regulatory assessment may still carry the flag it replaced.
  delete (attributes as { regulated?: boolean }).regulated;
  return { ...attributes, relatedIds: attributes.relatedIds ?? [], ...(description && { description }) };
}
