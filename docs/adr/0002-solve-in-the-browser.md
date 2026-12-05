# Solve in the browser, with no backend

The site is a Vite + Vue app that builds to static files; all solving runs in the browser. A Flask backend was considered and rejected: there is no data to store, and a server would add hosting cost and upkeep. The consequence is that solvers must be written in or compiled for JavaScript.
