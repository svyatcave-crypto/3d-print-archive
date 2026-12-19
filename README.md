# The 3D Print Archive

A website for sharing 3D models, sorted into zones.

| Zone | Who can open it |
| --- | --- |
| Dragons, Lego Bricks, Creator, and any you add | Everyone |
| Hider Items | Hider accounts |
| YouTube Awards | Awards accounts |
| Employees | Hider or awards accounts |

The admin can open everything, and is the only one who can create accounts (on the Admin page).

Plain HTML, CSS and JavaScript, with nothing to build. Supabase holds the accounts, prints and files,
and checks every rule itself, so the locks work even though the website's code is public.

The admin can also close Hider Items, YouTube Awards or Employees: open the zone, click **Edit**,
write a message and click **Show banner**. It covers the zone until the admin clicks **Remove banner**.

The **Websites** page is a public list of links. The admin pastes links in there, one on each line.

## Setup on a new Supabase project

1. In **SQL Editor**, paste in `supabase/setup.sql` and run it once.
2. In **Edge Functions**, make a function called `accounts` from `supabase/functions/accounts/index.ts`.
3. In **Authentication > Sign In / Providers**, turn off **Allow new users to sign up**.
4. In **Authentication > Users > Add user**, create your admin account.
5. Run `supabase/make-admin.sql` with that account's email filled in.
6. Put the project URL and **publishable** key in `config.js`. Never use a secret key there.

To put the site online, go to **Settings > Pages** on GitHub, choose **Deploy from a branch**,
then `main` and `/ (root)`.

Dragon photo: [astama81](https://commons.wikimedia.org/wiki/File:Dragon_Statue_of_Gelung_Kori_Temple,_Gilimanuk,_Bali.jpg), CC0.
