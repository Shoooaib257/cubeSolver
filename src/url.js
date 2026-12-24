// Rewrite the address for a view without adding a history entry. Falsy values are left out.
export function setQuery(view, values) {
  const url = new URL(location.href);
  if (url.searchParams.get("view") !== view) return; // not the view being shown
  url.search = new URLSearchParams([["view", view], ...Object.entries(values).filter(([, value]) => value)]);
  history.replaceState(null, "", url);
}
