# Offline use stores one whole build at a time

The solver's worker file has the same name in every build (cubing.js looks for it by that name), so a cache that mixed files from two builds could pair an old solver with a new page. The service worker therefore stores a complete build under its own version and serves only from it. A new version waits until the person presses Reload, because reloading on its own would lose a painted cube. A second tab left open across an update should be reloaded too.
