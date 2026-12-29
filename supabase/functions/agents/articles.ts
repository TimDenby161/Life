// Opens an article's link before anyone is shown it: the routine only sees
// search results, so a dead or made-up address is caught here. Every hop of a
// redirect has to be a safe link too, and nothing on the page is kept but the
// fact that it opens.
import { safeArticleUrl } from '../_shared/agents/steps.ts'

const TIMEOUT_MS = 8000
const MAX_HOPS = 4

/** Null when the link opens as a web page, otherwise why not, in a few words. */
export async function articleProblem(link: string): Promise<string | null> {
  let url = safeArticleUrl(link)
  const signal = AbortSignal.timeout(TIMEOUT_MS)
  try {
    for (let hop = 0; hop < MAX_HOPS; hop++) {
      if (!url) return 'not a safe link'
      const res = await fetch(url, { redirect: 'manual', signal, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; link check)', Accept: 'text/html' } })
      await res.body?.cancel()
      const next = res.headers.get('location')
      if (res.status >= 300 && res.status < 400 && next) {
        url = safeArticleUrl(new URL(next, url).href)
        continue
      }
      if (res.status !== 200) return `the page answered ${res.status}`
      return /text\/html|application\/xhtml/.test(res.headers.get('content-type') ?? '') ? null : 'not a web page'
    }
    return 'too many redirects'
  } catch {
    return 'the page did not open'
  }
}
