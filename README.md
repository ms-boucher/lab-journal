# Lab Journal setup

Three files: `index.html` (the app), `schema.sql` (the database), and this guide.
Plan on about 20 minutes.

## Before you start: school approval

Student work will be stored in a Supabase database that you control. The journal
stores no student names, emails or school IDs, only a random code and a label
like "P3-07". Students could still type personal details into an answer or show
a face in a photo, so check with your department head or IT that a hosted
database is acceptable for student work before the first class uses it.

## 1. Create the database

1. Sign up at supabase.com and create a new project. Pick a US region and save
   the database password somewhere safe.
2. Open **SQL Editor**, paste in all of `schema.sql`, and press **Run**.
3. Open **Authentication > Users > Add user**. Enter your email and a strong
   password, and tick "Auto confirm user".
4. Back in **SQL Editor**, run this one line with your email in it:

   ```sql
   insert into public.teachers select id from auth.users where email = 'you@school.org';
   ```

5. Recommended: in **Authentication > Sign In / Providers**, turn off
   "Allow new users to sign up". (A stranger who signed up could not see
   anything anyway, because only accounts in the `teachers` table have access.)

## 2. Connect the app

1. In Supabase, open **Project Settings > API** (or the **Connect** button).
   Copy the **Project URL** and the **publishable** key (older projects call it
   the **anon public** key).
2. Open `index.html` in a text editor. Near the top, replace the two `PASTE_...`
   values inside `CONFIG`.

Never use the `service_role` or `secret` key. The two values above are designed
to be public; the database rules are what protect the data.

## 3. Put it online

The app is one HTML file, so any static web host works: GitHub Pages, Netlify,
Cloudflare Pages, or a folder on a school web server. Upload `index.html` and
share the resulting address with students (a link in Canvas works well).
Canvas itself cannot host the file, because Canvas strips out scripts.

## 4. First run

1. Open the site, choose **Teacher sign-in**, and sign in.
2. **Students** tab: create one code per student, per section. Print the
   sign-in slips. Type names into "Private name" if you want to see who is who;
   those stay in your browser only. Use "Back up private names" to keep a copy.
3. **Home page** tab: fill in the course information.
4. **Lessons and projects** tab: a sample lab is there, hidden from students.
   Edit it or delete it, then publish your own.

## Exporting grades to Canvas

1. In Canvas: **Grades > Export > Export Entire Gradebook**.
2. In the journal: **Export grades**, load that file, match each journal label
   to a Canvas student (once), tick the entries, download.
3. In Canvas: **Grades > Import**, choose the downloaded file, and confirm.

The Canvas file is read in your browser and is never uploaded to the journal.

## Good to know

- Students who lose their slip: **Students > New code** gives them a fresh one;
  their work stays attached.
- Photos are shrunk before upload (about 150 to 300 KB each, up to 4 per
  question). Supabase's free tier has a database size limit, so if photo-heavy
  projects pile up, check **Database > Usage** now and then.
- Free Supabase projects pause after a period with no activity. Open the site
  over long breaks or restore the project from the Supabase dashboard.
- Back up: **Export grades > Download all grades for my records**, and Supabase
  has its own database backups under **Database > Backups**.

## Circuit Lab (simulations and circuit building)

- `circuitlab.js` is the simulator: a breadboard and schematic builder with a live circuit simulation and a beginner Arduino sketch runner. It is built from the four files in `src/` by `./build.sh`; edit those, not `circuitlab.js`.
- `lab.html` lists a simulation for every lesson, plus an open workbench. It needs no sign-in.
- In the journal, two new block types: **Simulation (not graded)** and **Build a circuit (graded)**. Students also get a **Circuit Lab** tab.
- Saving "Build a circuit" answers needs a one-time database update: paste `circuit-lab.sql` into Supabase > SQL Editor and press Run. New installs get it from `schema.sql`.
- The simulator is a teaching tool. Its sketch runner handles the beginner subset of Arduino code used in the lessons; real hardware is still the final test.
