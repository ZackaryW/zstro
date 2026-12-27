for (const menu of document.querySelectorAll<HTMLDetailsElement>('.zs-language, .zs-sections')) {
  const trigger = menu.querySelector('summary')!
  menu.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || !menu.open) return
    menu.open = false
    trigger.focus()
  })

  function dismiss(event: Event) {
    if (!menu.contains(event.target as Node)) menu.open = false
  }
  document.addEventListener('click', dismiss)
  document.addEventListener('focusin', dismiss)

  // Close section links on same-page navigation too.
  menu.querySelector('nav')?.addEventListener('click', () => { menu.open = false })
}

function fragment() {
  try {
    const id = decodeURIComponent(location.hash.slice(1))
    const target = document.getElementById(id)
    if (target?.matches('[data-zstro-module], [data-zstro-part="body"]')) return location.hash
  } catch { /* Ignore malformed percent escapes in shared links. */ }
  return ''
}

// Enhance only automatic routes. Keep the original URLs so switching after
// another fragment change never carries over a stale query or fragment.
for (const menu of document.querySelectorAll('.zs-fixed .zs-language')) {
  const links = Array.from(menu.querySelectorAll('a'), link => ({ link, url: link.getAttribute('href')! }))
  function refresh() {
    const suffix = location.search + fragment()
    for (const { link, url } of links) link.setAttribute('href', url + suffix)
  }
  refresh()
  window.addEventListener('hashchange', refresh)
  window.addEventListener('popstate', refresh)
  menu.addEventListener('toggle', refresh)
}
