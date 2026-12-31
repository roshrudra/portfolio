import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Mustache from "mustache";
import { imageSize } from "image-size";
import { buildResumePdf } from "./resume.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist");
const CONTENT = path.join(ROOT, "content");
const SOURCE = path.join(ROOT, "src");
const FILTER_IDS = ["all", "books", "papers", "commentary"];

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    };
    return entities[character];
  });

const inline = (value) =>
  escapeHtml(value)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>");

Mustache.escape = escapeHtml;

const readJson = async (name) => {
  const file = path.join(CONTENT, name);
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch (error) {
    throw new Error(`Could not read content/${name}: ${error.message}`);
  }
};

const readText = (relativePath) => readFile(path.join(ROOT, relativePath), "utf8");

const pad = (number) => String(number).padStart(2, "0");

const slugify = (value, fallback) => {
  const slug = String(value || "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || fallback;
};

const inspectImage = async (publicPath, label) => {
  if (!publicPath || /^https?:\/\//i.test(publicPath)) {
    throw new Error(`${label} must be a local image path.`);
  }

  const normalizedPath = publicPath.startsWith("/") ? publicPath : `/${publicPath}`;
  const file = path.join(ROOT, normalizedPath.replace(/^\/+/, ""));

  if (!file.startsWith(ROOT + path.sep)) {
    throw new Error(`${label} must stay inside the repository.`);
  }

  let dimensions;
  try {
    dimensions = imageSize(await readFile(file));
  } catch (error) {
    throw new Error(`${label} could not be read: ${error.message}`);
  }

  if (!dimensions.width || !dimensions.height) {
    throw new Error(`${label} has no readable image dimensions.`);
  }

  return {
    file,
    path: normalizedPath,
    width: dimensions.width,
    height: dimensions.height,
    type: dimensions.type
  };
};

const imageMimeTypes = {
  avif: "image/avif",
  gif: "image/gif",
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  png: "image/png",
  svg: "image/svg+xml",
  webp: "image/webp"
};

const mimeTypeFor = (image, label) => {
  const type = imageMimeTypes[image.type];
  if (!type) {
    throw new Error(`${label} must be a JPEG, PNG, WebP, AVIF, GIF or SVG image.`);
  }
  return type;
};

const [site, home, about, capabilities, work, experience, contact] = await Promise.all([
  readJson("site.json"),
  readJson("home.json"),
  readJson("about.json"),
  readJson("capabilities.json"),
  readJson("work.json"),
  readJson("experience.json"),
  readJson("contact.json")
]);

if (!site.url.endsWith("/")) {
  throw new Error("content/site.json: url must end with a trailing slash.");
}

site.seo = { ...site.seo };
site.github = site.github || "";
site.linkedin = site.linkedin || "";
site.orcid = site.orcid || "";

home.ledeHtml = inline(home.lede);
home.stats = home.stats || [];
home.marquee = home.marquee || [];

about.story = about.story.map((paragraph, index) => ({
  textHtml: inline(paragraph),
  isLead: index === 0
}));
about.quoteHtml = inline(about.quote);
about.profile.facts = about.profile.facts.map((fact) => ({
  ...fact,
  note: fact.note || ""
}));
about.operatingModel.steps = about.operatingModel.steps.map((step, index) => ({
  ...step,
  index: pad(index + 1)
}));

capabilities.items = capabilities.items.map((item, index) => ({
  ...item,
  index: pad(index + 1),
  delay: index % 2 === 1 ? 70 : 0
}));
capabilities.certification.descriptionHtml = inline(capabilities.certification.description);
capabilities.certification.skills = capabilities.certification.skills || [];

const seenSlugs = new Set();
work.items = work.items.map((item, index) => {
  item.filters = Array.isArray(item.filters) ? item.filters : [];
  const invalidFilters = item.filters.filter(
    (filter) => !FILTER_IDS.includes(filter) || filter === "all"
  );
  if (invalidFilters.length > 0) {
    throw new Error(
      `content/work.json: "${item.title}" has unknown filters: ${invalidFilters.join(", ")}`
    );
  }

  const slug = slugify(item.title, `work-${index + 1}`);
  if (seenSlugs.has(slug)) {
    throw new Error(`content/work.json: duplicate work title or slug "${slug}".`);
  }
  seenSlugs.add(slug);

  return {
    ...item,
    slug,
    index: pad(index + 1),
    caseNumber: pad(index + 1),
    revealDelay: index === 0 ? 0 : Math.min(index, 5) * 55,
    filterTags: item.filters.join(" "),
    dialog: {
      ...item.dialog,
      facts: item.dialog.facts.map((fact) => ({ ...fact, url: fact.url || "" })),
      situationHtml: inline(item.dialog.situation),
      changesHtml: item.dialog.changes.map(inline),
      outcomeHtml: inline(item.dialog.outcome)
    }
  };
});

const filterCount = (name) =>
  work.items.filter((item) => name === "all" || item.filters.includes(name)).length;

work.filters = FILTER_IDS.map((id) => {
  const active = id === "all";
  return {
    id,
    label: work.filterLabels[id],
    count: pad(filterCount(id)),
    active,
    pressed: String(active)
  };
});

work.itemSingular = work.itemSingular || "work";
work.itemPlural = work.itemPlural || "works";
work.totalLabel = `${work.items.length} ${work.items.length === 1 ? work.itemSingular : work.itemPlural}`;

experience.resumeHref = "/resume.pdf";
experience.resumeFileName = `${site.name.trim().replace(/\s+/g, "-")}-CV.pdf`;
experience.resumeImageHref = "/media/resume-with-image.pdf";
experience.resumeImageFileName = `${site.name.trim().replace(/\s+/g, "-")}-Resume-with-Image.pdf`;
experience.credentials.resumeImageLabel =
  experience.credentials.resumeImageLabel || "Download resume with image";
experience.roles = experience.roles.map((role) => ({
  ...role,
  current: Boolean(role.current),
  highlightsHtml: role.highlights.map(inline),
  hasSkills: Array.isArray(role.skills) && role.skills.length > 0,
  skillsAriaLabel: role.current ? "Current role skills" : "Role skills"
}));
experience.credentials.items = experience.credentials.items || [];
experience.education = experience.education || { label: "", title: "", items: [] };
experience.education.items = experience.education.items || [];
experience.record = experience.record || { label: "", heading: "", intro: "", groups: [] };
experience.record.groups = (experience.record.groups || []).map((group) => ({
  ...group,
  itemsHtml: (group.items || []).map(inline)
}));
experience.hasRecord = experience.record.groups.length > 0;

contact.meta = contact.meta.map((item) => {
  const url = item.url || "";
  return {
    ...item,
    url,
    linkLabel: item.linkLabel || item.value,
    isMail: /^(mailto:|tel:)/i.test(url)
  };
});

const portrait = await inspectImage(home.portrait.image, "Portrait image");
const social = await inspectImage(site.seo.ogImage, "Social image");

home.portrait.image = portrait.path;
home.portrait.width = portrait.width;
home.portrait.height = portrait.height;

site.seo.ogImage = social.path;
site.seo.ogImageUrl = new URL(social.path, site.url).href;
site.seo.ogImageWidth = social.width;
site.seo.ogImageHeight = social.height;
site.seo.ogImageType = mimeTypeFor(social, "Social image");

if (social.width / social.height < 1.8 || social.width / social.height > 2) {
  console.warn(
    `Warning: the social image is ${social.width}×${social.height}; 1200×630 is recommended.`
  );
}

const structuredData = {
  "@context": "https://schema.org",
  "@type": "ProfilePage",
  mainEntity: {
    "@type": "Person",
    name: site.name,
    url: site.url,
    image: site.seo.ogImageUrl,
    jobTitle: "Assistant Professor (Law), Ph.D. Scholar & Advocate",
    email: `mailto:${site.email}`,
    telephone: site.phone,
    worksFor: {
      "@type": "CollegeOrUniversity",
      name: "Asian Law College, CCSU, Noida"
    },
    address: {
      "@type": "PostalAddress",
      addressLocality: "New Delhi",
      addressCountry: "IN"
    },
    knowsAbout: [
      "Constitutional Law",
      "Human Rights Law",
      "Criminal Law and Procedure",
      "Technology, AI and Digital Governance",
      "Intellectual Property Rights",
      "Alternative Dispute Resolution",
      "Legal Research and Writing"
    ],
    sameAs: [site.github, site.linkedin, site.orcid].filter(Boolean)
  }
};
site.seo.jsonLd = JSON.stringify(structuredData, null, 2).replace(/</g, "\\u003c");

const manifest = {
  name: site.seo.title,
  short_name: site.name,
  description: site.seo.description,
  start_url: "/",
  scope: "/",
  display: "standalone",
  background_color: "#0d1411",
  theme_color: "#0d1411",
  icons: [
    {
      src: "/assets/icons/icon-192.png?v=scales-2",
      sizes: "192x192",
      type: "image/png"
    },
    {
      src: "/assets/icons/icon-512.png?v=scales-2",
      sizes: "512x512",
      type: "image/png"
    },
    {
      src: "/assets/icons/favicon.svg?v=scales-2",
      sizes: "any",
      type: "image/svg+xml"
    }
  ]
};

const buildDate = new Date().toISOString().slice(0, 10);
const view = {
  site,
  seo: site.seo,
  home,
  about,
  capabilities,
  work,
  experience,
  contact,
  year: new Date().getFullYear(),
  buildDate
};

const template = await readText("src/index.html");
const partialDirectory = path.join(SOURCE, "partials");
const partialFiles = await readdir(partialDirectory);
const partials = Object.fromEntries(
  await Promise.all(
    partialFiles
      .filter((file) => file.endsWith(".mustache"))
      .map(async (file) => [
        path.basename(file, ".mustache"),
        await readFile(path.join(partialDirectory, file), "utf8")
      ])
  )
);

const html = Mustache.render(template, view, partials);
if (/\{\{[^}]+\}\}/.test(html)) {
  throw new Error("Build output still contains unresolved template tags.");
}

const renderStatic = async (relativePath) =>
  Mustache.render(await readText(relativePath), view, partials);

const [notFound, robots, sitemap, headers] = await Promise.all([
  renderStatic("404.html"),
  renderStatic("robots.txt"),
  renderStatic("sitemap.xml"),
  readText("_headers")
]);

await rm(DIST, { recursive: true, force: true });
await mkdir(DIST, { recursive: true });

const staticFiles = ["styles.css", "script.js", "favicon.svg", "favicon.ico"];

await Promise.all([
  writeFile(path.join(DIST, "index.html"), html),
  writeFile(path.join(DIST, "404.html"), notFound),
  writeFile(path.join(DIST, "robots.txt"), robots),
  writeFile(path.join(DIST, "sitemap.xml"), sitemap),
  writeFile(path.join(DIST, "_headers"), headers),
  writeFile(path.join(DIST, "site.webmanifest"), JSON.stringify(manifest, null, 2)),
  ...staticFiles.map((file) => cp(path.join(ROOT, file), path.join(DIST, file))),
  cp(path.join(ROOT, "admin"), path.join(DIST, "admin"), { recursive: true }),
  cp(path.join(ROOT, "assets"), path.join(DIST, "assets"), { recursive: true }),
  cp(path.join(ROOT, "media"), path.join(DIST, "media"), { recursive: true })
]);

const legacyAliases = [];
if (["jpg", "jpeg"].includes(portrait.type)) {
  legacyAliases.push(cp(portrait.file, path.join(DIST, "portrait.jpg")));
}
if (["jpg", "jpeg"].includes(social.type)) {
  legacyAliases.push(cp(social.file, path.join(DIST, "og-image.jpg")));
}
await Promise.all(legacyAliases);

const resume = await buildResumePdf({ root: ROOT, contentDir: CONTENT, distDir: DIST });

console.log(
  `Built dist/ with ${work.items.length} publications, ${experience.roles.length} roles, ` +
    `${capabilities.items.length} expertise areas and ${experience.record.groups.length} record groups. ` +
    `CV: ${resume.templateName} (${resume.pageCount} page${resume.pageCount === 1 ? "" : "s"}).`
);
