import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigationType } from 'react-router'

/**
 * The content of every page. When the page changes it does what a browser does when it
 * loads one: here it doesn't load anything, only draws other content.
 */
export default function Content({ children }: { children: ReactNode }) {
  const main = useRef<HTMLElement>(null)
  const { pathname } = useLocation()
  const how = useNavigationType()
  const [title, setTitle] = useState('')

  // The name of the page is its main heading, so a new page needs nothing for this. The
  // heading can come later than the page, once its data has arrived.
  useEffect(() => {
    const read = () => {
      const heading = main.current!.querySelector('h1')?.textContent
      const now = heading ? `${heading} · Atlas Daily` : 'Atlas Daily'
      if (document.title === now) return
      document.title = now
      setTitle(now)
    }
    read()
    const observer = new MutationObserver(read)
    observer.observe(main.current!, { childList: true, characterData: true, subtree: true })
    return () => observer.disconnect()
  }, [])

  // PUSH is following a link. Going back is POP: the browser knows where you were.
  const last = useRef(pathname)
  useEffect(() => {
    if (last.current === pathname) return
    last.current = pathname
    if (how === 'PUSH') window.scrollTo(0, 0)
    // So that Tab goes on from the new content, unless it has taken the focus already.
    if (how !== 'REPLACE' && !main.current!.contains(document.activeElement)) {
      main.current!.focus({ preventScroll: true })
    }
  }, [pathname, how])

  return (
    <>
      {/* Read out loud when it changes. Without a page load, nothing else says it. */}
      <p className="hidden-text" aria-live="polite">
        {title}
      </p>
      <main ref={main} id="main" tabIndex={-1}>
        {children}
      </main>
    </>
  )
}
