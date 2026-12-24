# Times are kept only in the browser

Timer results are saved in `localStorage`, following ADR 0002: there is no backend and no account. The consequence is that times do not follow the person to another device, and clearing site data loses them.
