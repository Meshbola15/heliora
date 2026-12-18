HELIORA
=======

Solar and battery monitoring for Northvale Cold Chain's Westgate Depot:
120 kWp of rooftop solar (12 strings, 300 panels, 4 inverters) and a
200 kWh battery. Built with React 19, TypeScript, Vite and React Router.

Everything runs in the browser. There is no backend yet: sign-in, the
live telemetry feed, bookings, tickets and downloads are all simulated in
the client (see "What is simulated" below).


RUNNING IT
----------

  cd client
  pnpm install
  pnpm dev          dev server (http://localhost:5173, or the next free port)
  pnpm build        type-check and build to client/dist
  pnpm lint         ESLint

Demo sign-in
  email     amara.okafor@northvale.co
  password  westgate-2026
  code      482913
The other team members in src/data/org.ts can sign in with the same
password.


DEPLOYING (RENDER)
------------------

render.yaml describes a static site built from client/. Push to GitHub, then
in Render choose New > Blueprint and pick this repository. Later pushes to
the linked branch deploy automatically.

It sets the Node version, the rewrite that makes page URLs work on refresh,
long-term caching for /assets and basic security headers. No secrets are
needed.

Sign-in is simulated and the demo credentials ship in the page, so treat a
deployed copy as a public demo.


FOLDERS
-------

  client/           the web app (everything below is inside client/)
  render.yaml       Render deployment settings
  server/           empty, reserved for a future API (see "Server")
  package.json      root workspace; has `concurrently` for running
                    client and server together later


FILES  (client/src)
-------------------

Entry
  main.tsx                 Mounts the app; loads index.css then experience.css.
  App.tsx                  Routes. Auth pages (/login, /login/verify,
                           /forgot-password, /signed-out, /logout) and the
                           signed-in dashboard pages; pages load on demand.

Styles
  index.css                The original design: cards, buttons, chips,
                           segmented controls, rail, tables. Colours, type
                           (Outfit) and spacing live here.
  experience.css           Motion and interaction layer on top of the design
                           (all classes prefixed hx-): page transitions,
                           card entrances, popovers, tooltips, toasts,
                           command palette, skeletons, sticky header,
                           shortcut sheet, phone layout fixes.

Pages  (pages/)
  Overview.tsx  + .css     (/overview) Today at a glance: live output, energy today,
                           grid import, hour-by-hour chart, weather, monthly
                           yield, where today's energy went, strings table.
  Production.tsx + .css    Yield by day/month/year, performance ratio,
                           inverters, losses.
  Storage.tsx   + .css     Battery charge, health, cell temperature, charge
                           chart, the four battery units, charge sessions,
                           reserve floor.
  Strings.tsx   + .css     Roof layout of the 12 strings, string detail,
                           issue log, cleaning bookings.
  Panels.tsx               Module-level map of all 300 panels; hot-spot
                           ticket with the maintenance contractor.
  Billing.tsx   + .css     Savings, statements, payback.
  Settings.tsx  + .css     Site, tariff, battery reserve, alert rules, team
                           and invitations.

Sign-in  (auth/)
  AuthLayout.tsx           Shared layout: form on the left, product panel
                           on the right.
  Login.tsx                The first page of the site (/ leads here). Email
                           and password, SSO button, remember me, lockout
                           after 5 failed attempts. With a live session it
                           offers to continue or switch account.
  Verify.tsx               Six-digit email code with resend cooldown.
  Forgot.tsx               Password reset request.
  SignedOut.tsx            Signed out / signed out everywhere / expired.
  auth.css                 Styles for the above.

App frame  (shell/)
  Frame.tsx                Header + rail + page; redirects to sign-in when
                           there is no session.
  Header.tsx               Logo, site switcher, live status chip, search,
                           notifications (with the Activity log), account
                           menu.
  Rail.tsx, railIcons.tsx  Side navigation with the sliding indicator and
                           alert dots.
  nav.ts                   Page list, labels and keyboard shortcuts.
  CommandPalette.tsx       Cmd/Ctrl+K search for pages, strings and actions.
  Shortcuts.tsx            G-then-letter navigation, "/" and "?" shortcuts.
  preload.ts               Clears the preloader once the first page is
                           ready. Its markup and styles are inline in
                           client/index.html so it shows immediately.
  Intro.tsx                Short logo animation after signing in, once per
                           session.
  SiteState.tsx            Shown for sites that are not live yet.

State  (state/)
  context.ts, AppProvider.tsx
                           Shared app state: selected site, cleaning
                           bookings, repair ticket, reserve floor,
                           notifications, activity log, toasts.
  auth.ts, AuthProvider.tsx
                           Simulated sign-in service and session (stored in
                           localStorage, or sessionStorage without
                           "remember me"; expires after 12 hours).
  live.ts, LiveProvider.tsx
                           Runs the telemetry feed and hands each sample to
                           the pages.

Data  (data/)
  org.ts                   The company, sites, people, contractor, hardware
                           and product version.
  telemetry.ts             The simulated SCADA model (see below).

UI building blocks  (ui/)
  hooks.ts                 Count-up, first-load skeleton timing, ticker,
                           media query, simulated network actions, fail-once.
  CountUp.tsx              Animated numbers.
  Layout.tsx               Skeletons, empty state, error note.
  Popover.tsx, Menu.tsx    Popovers and the "..." row menus.
  Seg.tsx                  Segmented control with sliding thumb.
  Tip.tsx                  Tooltips.


WHAT IS SIMULATED
-----------------

Telemetry (data/telemetry.ts)
  A sample every 5 seconds on a site clock that starts at 13:40 on
  Sat 12 Dec 2026 and then runs in real time. Solar follows the sun and
  passing clouds; site load follows the cold store's compressor racks; the
  battery takes surplus up to 30 kW; the grid takes the rest. Every figure
  is derived from the same model, so pages always agree.

Network actions
  Booking a cleaning, raising a ticket and archive exports fail once per
  session and then succeed on retry, to show the error path. Downloads
  show a confirmation instead of producing a file.

Fixed data
  Hourly and monthly charts, forecasts, statements and history are fixed
  values written into the pages.


SERVER
------

server/ is a placeholder; it contains only an empty file named "re".
Nothing in the app calls a server. To add one, the places to replace are:
state/AuthProvider.tsx (sign-in), state/LiveProvider.tsx (telemetry), and
the usePending() actions in the pages (bookings, tickets, exports).
