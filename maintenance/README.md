# Maintenance portal

forwardlogautomation.github.io/maintenance/ : service visits per machine.

- **List** (most urgent first), **Year plan** (`#plan`) and one page per machine (`#m=<id>`). Forms are history steps.
- "Mark done" records the visit and plans the next one (date done + the machine's service interval, can be changed).
- Reminder emails at about 8 am: 14, 7 and 1 days before, and on the day. Overdue visits and dates to confirm on Mondays.
- Backend: Apps Script "Forwardlog Maintenance" with its own sheet (Machines, Visits, Config). Every call needs a
  Google sign-in and access to the portal key `maintenance`. Only admins can delete visits and change the reminder list.
- This repo is public: keep service dates and customer data in the sheet, never here.

Build: `python3 maintenance/src/build.py [<Apps Script /exec URL>]` (without a URL it keeps the current one).
