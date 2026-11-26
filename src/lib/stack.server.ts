import { getArticles, tagList } from "#src/lib/articles.js";
import { loadProjects } from "#src/lib/projects.server.js";

/**
 * The data behind the home stack. Its layout loader shares the project and article
 * lists across every section route.
 */
export async function stackLoader() {
  const [articles, projects] = await Promise.all([
    getArticles(),
    loadProjects(),
  ]);
  return {
    articles,
    tags: tagList(articles),
    projects,
  };
}
