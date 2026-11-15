import { POST_TAGS } from "$lib/post-tags.js";

export const load = async () => {
  const allPostFiles = import.meta.glob(`./posts/*/index.svx`);
  const iterablePostFiles = Object.entries(allPostFiles);

  const allPosts = await Promise.all(
    iterablePostFiles.map(async ([path, resolver]) => {
      const { metadata } = await resolver();

      return {
        meta: metadata,
        tags: metadata.tags,
        path: `/posts/${path.split("/").at(-2)}`,
      };
    })
  );
  allPosts.sort((a, b) => new Date(b.meta.first) - new Date(a.meta.first));
  return {
    allPosts,
    allTags: POST_TAGS,
  };
};
