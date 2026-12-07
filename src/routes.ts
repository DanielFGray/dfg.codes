import { type RouteConfig, route, index, layout } from '@react-router/dev/routes'

export default [
  // Articles used to live under /articles; the old addresses answer 301.
  route('articles/:slug?', './routes/legacy-articles.tsx'),
  route('music', './routes/music.tsx'),
  // Search used to be a page; it is now the timeline's ?q= filter.
  route('search', './routes/search.tsx'),

  layout('./layouts/main.tsx', [
    layout('./routes/timeline.tsx', [
      index('./routes/home.tsx'),
      route('projects', './routes/projects.tsx'),
      route('blog', './routes/blog.tsx'),
    ]),
    route('about', './routes/about.tsx'),
    route('blog/:slug', './routes/article.tsx'),
  ]),
] satisfies RouteConfig
