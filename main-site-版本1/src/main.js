import "./style.css";
import {
  categories,
  defaultLocale,
  dictionary,
  heroProjects,
  hotKeywords,
  locales,
} from "./config";

const STORAGE_KEYS = {
  locale: "ireland-life-navigator-locale",
  theme: "ireland-life-navigator-theme",
};

const state = {
  locale: getInitialLocale(),
  query: "",
  theme: getInitialTheme(),
};

const app = document.querySelector("#app");

function getInitialLocale() {
  const saved = localStorage.getItem(STORAGE_KEYS.locale);
  if (locales.some((locale) => locale.code === saved)) return saved;
  return defaultLocale;
}

function getInitialTheme() {
  const saved = localStorage.getItem(STORAGE_KEYS.theme);
  if (saved === "light" || saved === "dark") return saved;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function t(key) {
  return dictionary[state.locale][key] ?? dictionary[defaultLocale][key] ?? key;
}

function localize(value) {
  if (typeof value === "string") return value;
  return value?.[state.locale] ?? value?.[defaultLocale] ?? "";
}

function normalize(value) {
  return String(value).trim().toLowerCase();
}

function itemSearchText(item) {
  return normalize(
    [
      item.id,
      item.href,
      localize(item.title),
      localize(item.description),
      localize(item.status),
      ...(item.keywords ?? []),
      ...(localize(item.tags) || []),
      ...(item.items ?? []).flatMap((child) => [
        localize(child.title),
        child.href,
        child.badge,
        ...(child.keywords ?? []),
      ]),
    ]
      .filter(Boolean)
      .join(" "),
  );
}

function projectMatches(project) {
  if (!state.query) return true;
  return itemSearchText(project).includes(normalize(state.query));
}

function getFilteredCategories() {
  if (!state.query) return categories;

  const query = normalize(state.query);
  return categories
    .map((category) => {
      const categoryMatches = itemSearchText(category).includes(query);
      const items = categoryMatches
        ? category.items
        : category.items.filter((item) => itemSearchText(item).includes(query));

      return { ...category, items };
    })
    .filter((category) => category.items.length > 0);
}

function getStats() {
  const linkCount = categories.reduce((total, category) => total + category.items.length, 0);
  return [
    { value: heroProjects.length, label: t("statsProjects") },
    { value: categories.length, label: t("statsCategories") },
    { value: linkCount, label: t("statsLinks") },
  ];
}

function getHotItems() {
  return categories
    .flatMap((category) =>
      category.items.map((item) => ({
        ...item,
        categoryTitle: category.title,
      })),
    )
    .filter((item) => item.badge)
    .slice(0, 8);
}

function setTheme(theme) {
  state.theme = theme;
  localStorage.setItem(STORAGE_KEYS.theme, theme);
  document.documentElement.classList.toggle("dark", theme === "dark");
}

function setLocale(locale) {
  state.locale = locale;
  localStorage.setItem(STORAGE_KEYS.locale, locale);
  document.documentElement.lang = locale === "zh" ? "zh-CN" : "en";
  render();
}

function setQuery(query) {
  state.query = query;
  renderDynamicSections();
}

function renderShell() {
  app.innerHTML = `
    <div class="min-h-screen bg-sky-50 text-slate-950 antialiased transition-colors duration-300 dark:bg-[#121525] dark:text-white">
      <header class="site-header">
        <nav class="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <a href="/" class="brand-lockup" aria-label="${t("brand")}">
            <span class="brand-logo">439</span>
            <span class="min-w-0">
              <span class="block truncate text-base font-black sm:text-lg">${t("brand")}</span>
              <span class="block truncate text-xs font-bold text-sky-700 dark:text-sky-200">${t("brandHint")}</span>
            </span>
          </a>
          <div class="hidden flex-1 justify-center gap-2 md:flex">
            <a class="nav-pill" href="/">${t("navHome")}</a>
            <a class="nav-pill" href="#projects">${t("navProjects")}</a>
            <a class="nav-pill" href="#categories">${t("navCategories")}</a>
            <a class="nav-pill" href="#about">${t("navAbout")}</a>
          </div>
          <div class="ml-auto flex items-center gap-2">
            <button id="theme-toggle" class="small-button" type="button" aria-label="${state.theme === "dark" ? t("themeLight") : t("themeDark")}">
              ${state.theme === "dark" ? t("themeLight") : t("themeDark")}
            </button>
            <button id="locale-toggle" class="small-button strong" type="button" aria-label="${t("languageLabel")}">
              ${state.locale === "zh" ? "EN" : "中文"}
            </button>
          </div>
        </nav>
      </header>

      <main class="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
        <section class="portal-hero">
          <div class="hero-copy">
            <p class="eyebrow">${t("heroEyebrow")}</p>
            <h1>${t("heroTitle")}</h1>
            <p>${t("heroDescription")}</p>
            <div class="mt-5 flex flex-wrap gap-2">
              <a href="#projects" class="primary-button">${t("primaryCta")}</a>
              <a href="#categories" class="secondary-button">${t("secondaryCta")}</a>
            </div>
          </div>
          <div class="search-board">
            <label for="global-search">${t("searchLabel")}</label>
            <div class="search-row">
              <input id="global-search" type="search" value="${escapeHtml(state.query)}" placeholder="${t("searchPlaceholder")}" autocomplete="off" />
              <button id="clear-search" type="button">${t("clearLabel")}</button>
            </div>
            <div class="hot-searches">
              <span>${t("hotSearchLabel")}</span>
              <div id="hot-keywords"></div>
            </div>
          </div>
        </section>

        <section class="stats-strip" id="stats-row"></section>

        <section class="layout-grid">
          <aside class="side-panel">
            <h2>${t("rankingTitle")}</h2>
            <div id="hot-list" class="mt-3 grid gap-2"></div>
          </aside>

          <div class="main-column">
            <section id="projects" class="portal-section">
              <div class="section-heading">
                <div>
                  <h2>${t("featuredTitle")}</h2>
                  <p>${t("featuredSubtitle")}</p>
                </div>
              </div>
              <div id="project-grid" class="project-grid"></div>
            </section>

            <section id="categories" class="portal-section">
              <div class="section-heading">
                <div>
                  <h2>${t("categoriesTitle")}</h2>
                  <p>${t("categoriesSubtitle")}</p>
                </div>
              </div>
              <div id="category-grid" class="category-grid"></div>
              <div id="empty-state" class="hidden empty-state"></div>
            </section>
          </div>
        </section>
      </main>

      <footer id="about" class="site-footer">
        ${t("footerText")}
      </footer>
    </div>
  `;
}

function render() {
  setTheme(state.theme);
  renderShell();
  renderStaticSections();
  renderDynamicSections();
  bindEvents();
}

function renderStaticSections() {
  document.querySelector("#stats-row").innerHTML = getStats()
    .map(
      (stat) => `
        <div class="stat-card">
          <strong>${stat.value}</strong>
          <span>${stat.label}</span>
        </div>
      `,
    )
    .join("");

  document.querySelector("#hot-keywords").innerHTML = hotKeywords
    .map(
      (keyword) => `
        <button class="keyword-chip" type="button" data-query="${escapeHtml(keyword.query)}">
          ${localize(keyword)}
        </button>
      `,
    )
    .join("");

  document.querySelector("#hot-list").innerHTML = getHotItems()
    .map(
      (item, index) => `
        <a href="${item.href}" class="rank-link">
          <span>${String(index + 1).padStart(2, "0")}</span>
          <strong>${localize(item.title)}</strong>
        </a>
      `,
    )
    .join("");
}

function renderDynamicSections() {
  renderProjects();
  renderCategories();
  const searchInput = document.querySelector("#global-search");
  if (searchInput && searchInput.value !== state.query) {
    searchInput.value = state.query;
  }
}

function renderProjects() {
  const projects = heroProjects.filter(projectMatches);
  document.querySelector("#project-grid").innerHTML = projects
    .map(
      (project) => `
        <a href="${project.href}" class="project-card accent-${project.accent}">
          <span class="rank-badge">${project.rank}</span>
          <span class="status-pill">${localize(project.status)}</span>
          <span class="project-mark">${project.id.toUpperCase().slice(0, 2)}</span>
          <strong>${localize(project.title)}</strong>
          <p>${localize(project.description)}</p>
          <span class="play-button">${t("openLabel")}</span>
          <span class="tag-row">
            ${localize(project.tags)
              .map((tag) => `<small>${tag}</small>`)
              .join("")}
          </span>
        </a>
      `,
    )
    .join("");
}

function renderCategories() {
  const filteredCategories = getFilteredCategories();
  const emptyState = document.querySelector("#empty-state");
  document.querySelector("#category-grid").innerHTML = filteredCategories
    .map(
      (category) => `
        <article class="category-card tone-${category.color}">
          <div class="category-title">
            <span>${category.id.slice(0, 2).toUpperCase()}</span>
            <div>
              <h3>${localize(category.title)}</h3>
              <p>${localize(category.description)}</p>
            </div>
          </div>
          <div class="directory-grid">
            ${category.items
              .map(
                (item) => `
                  <a href="${item.href}" class="directory-link">
                    <strong>${localize(item.title)}</strong>
                    ${item.badge ? `<em>${item.badge}</em>` : ""}
                  </a>
                `,
              )
              .join("")}
          </div>
        </article>
      `,
    )
    .join("");

  const hasAnyResult = heroProjects.some(projectMatches) || filteredCategories.length > 0;
  emptyState.classList.toggle("hidden", hasAnyResult);
  emptyState.innerHTML = `
    <h3>${t("emptyTitle")}</h3>
    <p>${t("emptyDescription")}</p>
  `;
}

function bindEvents() {
  document.querySelector("#global-search").addEventListener("input", (event) => {
    setQuery(event.target.value);
  });

  document.querySelector("#clear-search").addEventListener("click", () => {
    setQuery("");
    document.querySelector("#global-search").focus();
  });

  document.querySelectorAll(".keyword-chip").forEach((button) => {
    button.addEventListener("click", () => {
      setQuery(button.dataset.query);
      document.querySelector("#global-search").focus();
    });
  });

  document.querySelector("#locale-toggle").addEventListener("click", () => {
    setLocale(state.locale === "zh" ? "en" : "zh");
  });

  document.querySelector("#theme-toggle").addEventListener("click", () => {
    setTheme(state.theme === "dark" ? "light" : "dark");
    render();
  });
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

render();
