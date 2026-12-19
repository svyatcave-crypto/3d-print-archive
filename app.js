"use strict";

const cfg = window.ARCHIVE_CONFIG || {};
const db = cfg.url && cfg.publishableKey
  ? window.supabase.createClient(cfg.url, cfg.publishableKey)
  : null;

// Shown only until the site is connected to Supabase.
const STARTER = [
  { id: "1", slug: "dragons", name: "Dragons", access: "public" },
  { id: "2", slug: "lego-bricks", name: "Lego Bricks", access: "public" },
  { id: "3", slug: "creator", name: "Creator", access: "public" },
  { id: "4", slug: "hider-items", name: "Hider Items", access: "hideout" },
  { id: "5", slug: "youtube-awards", name: "YouTube Awards", access: "awards" },
  { id: "6", slug: "employees", name: "Employees", access: "employees" },
];

// What each locked zone asks for.
const NEEDS = {
  hideout: "a Hider account",
  awards: "an awards account",
  employees: "a Hider or awards account",
};

const me = { user: null, admin: false, hideout: false, awards: false };

// Only decides what the page shows. Supabase does the real locking.
const canOpen = (access) => access === "public" || me.admin
  || (access === "hideout" && me.hideout)
  || (access === "awards" && me.awards)
  || (access === "employees" && (me.hideout || me.awards));
const main = document.querySelector("main");
let visit = 0; // goes up on every page change, so slow old pages can't overwrite new ones

/* ---------- Helpers ---------- */

// Builds an element. Text is always added as text, never as HTML.
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "class") el.className = v;
    else if (v === true) el.setAttribute(k, "");
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  el.append(...kids.flat().filter((k) => k != null && k !== false));
  return el;
}

function must({ data, error }) {
  if (error) throw error;
  return data;
}

const getCategories = async () => db
  ? must(await db.from("categories").select("*").order("created_at").order("name"))
  : STARTER;

const PHOTOS = { dragons: "dragon.jpg" };

const SHAPES = {
  creator: "M150 14 L177 76 L244 82 L193 126 L209 194 L150 158 L91 194 L107 126 L56 82 L123 76 Z",
  "youtube-awards": "M50 36 H250 V200 H50 Z M124 74 L192 117 L124 160 Z",
  employees: "M92 48 H134 V20 H166 V48 H208 V200 H92 Z M150 76 a21 21 0 1 0 .1 0 Z M112 178 C112 122 188 122 188 178 Z",
  "lego-bricks": "M40 200 V76 H62 V50 H108 V76 H127 V50 H173 V76 H192 V50 H238 V76 H260 V200 Z",
  "hider-items": "M20 200 V190 H44 V108 H24 L150 18 L196 51 V30 H222 V69 L276 108 H256 V190 H280 V200 Z M122 200 V128 H178 V200 Z M76 124 H102 V150 H76 Z M198 124 H224 V150 H198 Z",
  other: "M70 70 L150 30 L230 70 V160 L150 200 L70 160 Z",
};

function art(shape) {
  if (PHOTOS[shape]) return h("img", { class: "art photo-art", src: PHOTOS[shape], alt: "" });
  const box = h("div", { class: "art", "aria-hidden": "true" });
  const id = "s-" + Math.random().toString(36).slice(2);
  let lines = "";
  for (let y = 4; y < 200; y += 8) lines += `<rect x="0" y="${y}" width="300" height="6.4" rx="3"/>`;
  // Only fixed strings from this file go in here.
  box.innerHTML = `<svg viewBox="0 0 300 200" width="100%" height="100%" preserveAspectRatio="xMidYMax meet">
    <clipPath id="${id}"><path clip-rule="evenodd" d="${SHAPES[shape] || SHAPES.other}"/></clipPath>
    <g class="layers"><g clip-path="url(#${id})" fill="currentColor">${lines}</g></g></svg>`;
  return box;
}

function friendly(err) {
  const text = String((err && err.message) || err);
  if (/invalid login/i.test(text)) return "That email or password isn't right.";
  if (err && err.code === "23505") return "There is already a category with that name.";
  if (err && err.code === "23503") return "This category still has prints in it. Delete those first.";
  if (/fetch|network/i.test(text)) return "Can't reach the archive. Check your internet and try again.";
  return text;
}

// Runs a form's work with the button switched off, and shows how it went.
function formHandler(work) {
  return async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const btn = form.querySelector("button");
    const msg = form.querySelector(".msg");
    msg.className = "msg";
    msg.textContent = "Working…";
    btn.disabled = true;
    try {
      msg.textContent = (await work(form)) || "";
      msg.classList.add("good");
    } catch (err) {
      msg.textContent = friendly(err);
      msg.classList.add("bad");
    }
    btn.disabled = false;
  };
}

const message = () => h("p", { class: "msg", role: "status" });

/* ---------- Pages ---------- */

async function homePage() {
  const cats = await getCategories();
  const open = cats.filter((c) => c.access === "public");
  const locked = cats.filter((c) => c.access !== "public");
  const card = (c) => h("a", { class: "cat " + (c.access === "public" ? c.slug : "locked " + c.access), href: "#/c/" + c.slug },
    art(c.slug),
    h("div", { class: "label" },
      h("h2", {}, c.name),
      c.access !== "public" && h("span", {}, canOpen(c.access) ? "Unlocked for you." : `Locked. You need ${NEEDS[c.access]}.`)));
  return [
    h("div", { class: "intro" },
      h("h1", {}, "The 3D Print Archive"),
      h("p", {}, "Pick a category, find a model, and print it."),
      h("a", { class: "btn big", href: "#/websites" }, "Websites")),
    h("div", { class: "cats" }, open.map(card)),
    h("div", { class: "cats" }, locked.map(card)),
  ];
}

async function categoryPage(slug) {
  const cat = (await getCategories()).find((c) => c.slug === slug);
  if (!cat) return notFound();
  if (cat.banner) return bannerPage(cat);
  const head = h("div", { class: "intro" },
    h("a", { class: "back", href: "#/" }, "All categories"),
    h("h1", {}, cat.name));
  if (me.admin && cat.access !== "public") head.append(bannerEditor(cat));

  if (!canOpen(cat.access)) {
    head.append(h("p", {}, me.user
      ? `This account can't open this zone. It needs ${NEEDS[cat.access]}.`
      : `Sign in with ${NEEDS[cat.access]} to see what's in here.`));
    return me.user ? [head] : [head, signInForm()];
  }

  const prints = db
    ? must(await db.from("prints").select("*").eq("category_id", cat.id).order("created_at", { ascending: false }))
    : [];
  if (!prints.length) {
    return [head, h("div", { class: "empty" },
      h("h2", {}, "Nothing here yet"),
      h("p", {}, me.admin ? "Add the first print from the admin page." : "New prints will show up here when they're added."),
      me.admin && h("p", {}, h("a", { href: "#/admin" }, "Open the admin page")))];
  }

  // The files are private, so ask for links that work for one hour.
  const paths = prints.map((p) => p.image_path).filter(Boolean);
  const urls = {};
  if (paths.length) {
    for (const s of must(await db.storage.from("prints").createSignedUrls(paths, 3600))) urls[s.path] = s.signedUrl;
  }
  return [head, h("div", { class: "prints" }, prints.map((p) => h("article", { class: "print" },
    urls[p.image_path]
      ? h("img", { class: "photo", src: urls[p.image_path], alt: p.title, loading: "lazy" })
      : h("div", { class: "photo nophoto" }, "No photo"),
    h("div", { class: "body" },
      h("h3", {}, p.title),
      p.description && h("p", {}, p.description),
      p.file_path && downloadButton(p)))))];
}

/* Websites: a public list of links. Only the admin can change it. */

async function websitesPage() {
  const sites = db ? must(await db.from("websites").select("*").order("created_at").order("position")) : [];
  const address = (url) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
  return [
    h("div", { class: "intro" },
      h("a", { class: "back", href: "#/" }, "All categories"),
      h("h1", {}, "Websites")),
    me.admin && h("form", { class: "panel sites-form", onsubmit: formHandler(saveWebsites) },
      h("label", {}, "Paste your links",
        h("span", { class: "hint" }, "One on each line. You can type a name before a link, like: My Shop https://example.com"),
        h("textarea", { name: "links", required: true })),
      message(),
      h("button", { class: "btn" }, "Add websites")),
    sites.length
      ? h("ul", { class: "sites" }, sites.map((s) => h("li", {},
        h("a", { href: s.url, target: "_blank", rel: "noopener" },
          h("strong", {}, s.name || address(s.url)),
          s.name && h("span", {}, address(s.url))),
        me.admin && deleteButton(s.name || address(s.url), async () => {
          must(await db.from("websites").delete().eq("id", s.id));
        }))))
      : h("div", { class: "empty" },
        h("h2", {}, "No websites yet"),
        h("p", {}, me.admin ? "Paste your links in the box above." : "Links will show up here when they're added.")),
  ].filter(Boolean);
}

// Turns pasted text into links. Each line is a link, or a name and then a link.
function readLinks(text) {
  const lines = text.replace(/(https?:\/\/\S+)[ \t]+/gi, "$1\n").split("\n").map((l) => l.trim()).filter(Boolean);
  return lines.map((line, position) => {
    const [, name, last] = line.match(/^(.*?)\s*(\S+)$/);
    const typed = last.replace(/[,;]+$/, "");
    let url;
    try {
      url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(typed) ? typed : "https://" + typed);
    } catch { /* handled below */ }
    if (!url || !/^https?:$/.test(url.protocol) || !url.hostname.includes(".")) {
      throw new Error(`This doesn't look like a link: ${line}`);
    }
    return { url: url.href, name: name.replace(/[\s:,-]+$/, "").slice(0, 120), position };
  });
}

async function saveWebsites(form) {
  const links = readLinks(form.links.value);
  if (!links.length) throw new Error("Paste at least one link.");
  // Links already on the list are skipped.
  const added = must(await db.from("websites").upsert(links, { onConflict: "url", ignoreDuplicates: true }).select("id")).length;
  const skipped = links.length - added;
  await show(`Added ${added} ${added === 1 ? "website" : "websites"}.${skipped ? ` Skipped ${skipped} already on the list.` : ""}`);
}

/* A banner closes a whole zone. Only the admin can show or remove one. */

async function setBanner(cat, banner) {
  // Asking for the row back proves the change was really saved.
  must(await db.from("categories").update({ banner }).eq("id", cat.id).select("id").single());
  await show();
}

function bannerPage(cat) {
  return [h("section", { class: "banner" },
    h("p", { class: "banner-zone" }, cat.name),
    h("h1", {}, cat.banner),
    h("a", { class: "back", href: "#/" }, "Back to all categories"),
    me.admin && h("form", { onsubmit: formHandler(() => setBanner(cat, null)) },
      message(),
      h("button", { class: "btn light" }, "Remove banner")))];
}

function bannerEditor(cat) {
  const form = h("form", {
    class: "panel signin", hidden: true,
    onsubmit: formHandler((f) => {
      const text = f.text.value.trim();
      if (!text) throw new Error("Write what the banner should say.");
      return setBanner(cat, text);
    }),
  },
  h("label", {}, "Banner message",
    h("span", { class: "hint" }, "This covers the whole zone for everyone until you remove it."),
    h("textarea", { name: "text", maxlength: 500, required: true })),
  message(),
  h("button", { class: "btn" }, "Show banner"));
  const toggle = h("button", {
    class: "btn edit", type: "button", "aria-expanded": "false",
    onclick: () => {
      form.hidden = !form.hidden;
      toggle.textContent = form.hidden ? "Edit" : "Close";
      toggle.setAttribute("aria-expanded", String(!form.hidden));
      if (!form.hidden) form.text.focus();
    },
  }, "Edit");
  return h("div", { class: "editor" }, toggle, form);
}

function downloadButton(p) {
  const label = "Download";
  return h("button", {
    class: "btn", type: "button", "aria-label": `Download ${p.title}`,
    onclick: async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      try {
        const { signedUrl } = must(await db.storage.from("prints")
          .createSignedUrl(p.file_path, 60, { download: p.file_name || true }));
        location.href = signedUrl;
        btn.textContent = label;
      } catch {
        btn.textContent = "Didn't work. Try again";
      }
      btn.disabled = false;
    },
  }, label);
}

function signInForm() {
  if (!db) return h("div", { class: "empty" }, h("p", {}, "Signing in will work once the site is connected to Supabase."));
  return h("form", {
    class: "panel signin",
    onsubmit: formHandler(async (form) => {
      must(await db.auth.signInWithPassword({ email: form.email.value.trim(), password: form.password.value }));
      await loadMe();
      await show();
    }),
  },
  h("label", {}, "Email", h("input", { name: "email", type: "email", autocomplete: "username", required: true })),
  h("label", {}, "Password", h("input", { name: "password", type: "password", autocomplete: "current-password", required: true })),
  message(),
  h("button", { class: "btn" }, "Sign in"));
}

async function adminPage() {
  const head = h("div", { class: "intro" }, h("h1", {}, "Admin"));
  if (!me.admin) {
    head.append(h("p", {}, me.user ? "This account isn't an admin." : "Sign in with the admin account to add prints and categories."));
    return me.user ? [head] : [head, signInForm()];
  }
  const cats = await getCategories();
  const prints = must(await db.from("prints").select("*").order("created_at", { ascending: false }));
  const nameOf = Object.fromEntries(cats.map((c) => [c.id, c.name]));

  const addPrint = h("form", { class: "panel", onsubmit: formHandler(savePrint) },
    h("h2", {}, "Add a print"),
    h("label", {}, "Category", h("select", { name: "category", required: true },
      cats.map((c) => h("option", { value: c.id }, c.name)))),
    h("label", {}, "Name", h("input", { name: "title", maxlength: 120, required: true })),
    h("label", {}, "Description", h("textarea", { name: "description", maxlength: 4000 })),
    h("label", {}, "Photo", h("input", { name: "photo", type: "file", accept: "image/png,image/jpeg,image/webp,image/gif" })),
    h("label", {}, "3D file", h("span", { class: "hint" }, "STL, 3MF, OBJ, STEP or ZIP"),
      h("input", { name: "model", type: "file", accept: ".stl,.3mf,.obj,.step,.stp,.zip", required: true })),
    message(),
    h("button", { class: "btn" }, "Add print"));

  const addCategory = h("form", { onsubmit: formHandler(saveCategory) },
    h("label", {}, "New category", h("input", { name: "name", maxlength: 60, required: true })),
    message(),
    h("button", { class: "btn" }, "Add category"));

  return [head, h("div", { class: "admin" },
    addPrint,
    h("section", { class: "panel" },
      h("h2", {}, "Categories"),
      addCategory,
      h("ul", { class: "rows" }, cats.map((c) => h("li", {},
        h("span", {}, c.name),
        c.access !== "public"
          ? h("span", { class: "hint" }, "Needs " + NEEDS[c.access])
          : deleteButton(c.name, async () => {
            must(await db.from("categories").delete().eq("id", c.id));
          }))))),
    await accountsPanel(),
    h("section", { class: "panel" },
      h("h2", {}, "All prints"),
      prints.length
        ? h("ul", { class: "rows" }, prints.map((p) => h("li", {},
          h("span", {}, p.title, h("br"), h("span", { class: "hint" }, nameOf[p.category_id])),
          deleteButton(p.title, async () => {
            must(await db.from("prints").delete().eq("id", p.id));
            const files = [p.image_path, p.file_path].filter(Boolean);
            if (files.length) must(await db.storage.from("prints").remove(files));
          }))))
        : h("p", {}, "No prints yet.")))];
}

/* Accounts are made by a Supabase function that checks you are the admin. */

async function accounts(body) {
  const { data, error } = await db.functions.invoke("accounts", { body });
  if (error) throw new Error("The accounts service didn't answer. Try again in a moment.");
  if (data.error) throw new Error(data.error);
  return data;
}

async function accountsPanel() {
  const form = h("form", { onsubmit: formHandler(saveAccount) },
    h("label", {}, "Email", h("input", { name: "email", type: "email", autocomplete: "off", required: true })),
    h("label", {}, "Password", h("span", { class: "hint" }, "At least 8 characters. You give this to the person."),
      h("input", { name: "password", type: "text", autocomplete: "off", minlength: 8, required: true })),
    h("fieldset", {},
      h("legend", {}, "What can they open?"),
      h("label", { class: "check" }, h("input", { name: "hideout", type: "checkbox" }), "Hider Items"),
      h("label", { class: "check" }, h("input", { name: "awards", type: "checkbox" }), "YouTube Awards"),
      h("span", { class: "hint" }, "Either one also opens Employees.")),
    message(),
    h("button", { class: "btn" }, "Create account"));

  let list;
  try {
    const { accounts: people } = await accounts({ action: "list" });
    list = people.length
      ? h("ul", { class: "rows" }, people.map((p) => h("li", {},
        h("span", {}, p.email, h("br"), h("span", { class: "hint" },
          [p.has_hideout && "Hider", p.has_awards && "Awards"].filter(Boolean).join(" and "))),
        deleteButton(p.email, () => accounts({ action: "delete", user_id: p.user_id })))))
      : h("p", {}, "No accounts yet.");
  } catch (err) {
    list = h("p", { class: "msg bad" }, friendly(err));
  }
  return h("section", { class: "panel" }, h("h2", {}, "Accounts"), form, list);
}

async function saveAccount(form) {
  const email = form.email.value.trim();
  if (!form.hideout.checked && !form.awards.checked) throw new Error("Tick at least one thing they can open.");
  await accounts({
    action: "create", email, password: form.password.value,
    hideout: form.hideout.checked, awards: form.awards.checked,
  });
  await show(`Created an account for ${email}.`);
}

async function savePrint(form) {
  const category = form.category.value;
  const bucket = db.storage.from("prints");
  const uploaded = [];
  const upload = async (file) => {
    if (!file) return null;
    const safe = file.name.replace(/[^\w.-]+/g, "_").slice(-100);
    const path = `${category}/${crypto.randomUUID()}/${safe}`;
    must(await bucket.upload(path, file));
    uploaded.push(path);
    return path;
  };
  const model = form.model.files[0];
  const title = form.title.value.trim();
  if (!title) throw new Error("Give the print a name.");
  try {
    const image_path = await upload(form.photo.files[0]);
    const file_path = await upload(model);
    must(await db.from("prints").insert({
      category_id: category, title, description: form.description.value.trim(),
      image_path, file_path, file_name: model.name,
    }));
  } catch (err) {
    if (uploaded.length) await bucket.remove(uploaded); // don't leave half-finished uploads behind
    throw err;
  }
  await show(`Added “${title}”.`);
}

async function saveCategory(form) {
  const name = form.name.value.trim();
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (!slug) throw new Error("Use some letters or numbers in the name.");
  must(await db.from("categories").insert({ name, slug }));
  await show(`Added “${name}”.`);
}

// Needs two clicks, so nothing is deleted by accident.
function deleteButton(name, work) {
  let sure = false;
  return h("button", {
    class: "btn plain", type: "button", "aria-label": `Delete ${name}`,
    onclick: async (e) => {
      const btn = e.currentTarget;
      if (!sure) {
        sure = true;
        btn.textContent = "Click again to delete";
        btn.setAttribute("aria-label", `Click again to delete ${name}`);
        return;
      }
      btn.disabled = true;
      try {
        await work();
        await show(`Deleted “${name}”.`);
      } catch (err) {
        btn.disabled = false;
        sure = false;
        btn.textContent = "Delete";
        btn.setAttribute("aria-label", `Delete ${name}`);
        toast(friendly(err));
      }
    },
  }, "Delete");
}

const notFound = () => [h("div", { class: "intro" },
  h("h1", {}, "That page isn't here"),
  h("a", { class: "back", href: "#/" }, "All categories"))];

/* ---------- Running the site ---------- */

function toast(text) {
  const bar = document.querySelector("#notice");
  bar.textContent = text;
  bar.hidden = !text;
}

async function loadMe() {
  me.user = null;
  me.admin = me.hideout = me.awards = false;
  if (!db) return;
  const { session } = must(await db.auth.getSession());
  if (!session) return;
  me.user = session.user;
  const row = must(await db.from("members").select("is_admin, has_hideout, has_awards").eq("user_id", me.user.id).maybeSingle());
  me.admin = !!(row && row.is_admin);
  me.hideout = !!(row && row.has_hideout);
  me.awards = !!(row && row.has_awards);
}

async function show(note) {
  const mine = ++visit;
  const [page, slug] = location.hash.replace(/^#\/?/, "").split("/");
  let content;
  try {
    content = page === "" ? await homePage()
      : page === "admin" ? await adminPage()
      : page === "websites" ? await websitesPage()
      : page === "c" ? await categoryPage(slug)
      : notFound();
  } catch (err) {
    content = [h("div", { class: "empty" },
      h("h2", {}, "This page didn't load"),
      h("p", {}, friendly(err)),
      h("p", {}, h("button", { class: "btn", type: "button", onclick: () => show() }, "Try again")))];
  }
  if (mine !== visit) return;
  main.replaceChildren(...content);
  document.body.classList.toggle("covered", !!main.querySelector(".banner"));
  toast(note || (db ? "" : "Preview only: not connected to Supabase yet."));
  document.querySelector("#signout").hidden = !me.user;
  for (const a of document.querySelectorAll("nav a")) {
    if (a.getAttribute("href") === (location.hash || "#/")) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
}

window.addEventListener("hashchange", async () => {
  await show();
  window.scrollTo(0, 0);
  main.focus({ preventScroll: true });
});

document.querySelector("#signout").addEventListener("click", async () => {
  await db.auth.signOut({ scope: "local" });
  await loadMe();
  await show("Signed out.");
});

loadMe().catch(() => {}).then(() => show());
