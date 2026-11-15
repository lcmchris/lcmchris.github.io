export const POST_TAGS = Object.freeze(["Projects", "Review", "Writing"]);

export function isPostTag(value) {
  return POST_TAGS.includes(value);
}
