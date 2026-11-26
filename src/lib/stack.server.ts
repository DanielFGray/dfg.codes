import { getArticles, tagList } from "#src/lib/articles.js";
import { loadProjects } from "#src/lib/projects.server.js";

/**
 * The data behind the home stack. Every section route uses this loader, so the server
 * HTML of each one carries the project list and the article list.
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
