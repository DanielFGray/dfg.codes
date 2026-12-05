import { redirect } from 'react-router'

// /music is a short link to the music lessons site. A 302 keeps browsers from
// caching it, so /music can become a page here later.
export function loader() {
  throw redirect('https://dfg.rocks', 302)
}
