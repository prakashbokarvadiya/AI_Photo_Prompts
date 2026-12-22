import {
  supabase,
  isSupabaseConfigured
} from "./config.js";

const state = {
  photos: [],
  filteredPhotos: [],
  loaded: false,
  search: "",
  category: "All",
  viewMode: "home", // "home" | "reels"
  activeIndex: 0,
  targetPhotoId: new URLSearchParams(window.location.search).get("photo"),
  preloadedUrls: new Set(),
  observer: null
};

// DOM Elements
const homeView = document.getElementById("homeView");
const reelsView = document.getElementById("reelsView");
const configBanner = document.getElementById("configBanner");
const openReelsModeBtn = document.getElementById("openReelsModeBtn");
const backToHomeBtn = document.getElementById("backToHomeBtn");

const searchInput = document.getElementById("searchInput");
const clearSearchBtn = document.getElementById("clearSearchBtn");
const categoryBar = document.getElementById("categoryBar");
const homeMeta = document.getElementById("homeMeta");
const homeCount = document.getElementById("homeCount");
const homeGrid = document.getElementById("homeGrid");

const loadingState = document.getElementById("loadingState");
const emptyState = document.getElementById("emptyState");
const emptyTitle = document.getElementById("emptyTitle");
const emptyDesc = document.getElementById("emptyDesc");
const retryBtn = document.getElementById("retryBtn");
const resetSearchBtn = document.getElementById("resetSearchBtn");
const reelsFeed = document.getElementById("reelsFeed");

const desktopNavArrows = document.getElementById("desktopNavArrows");
const prevReelBtn = document.getElementById("prevReelBtn");
const nextReelBtn = document.getElementById("nextReelBtn");

const promptSheet = document.getElementById("promptSheet");
const sheetTitle = document.getElementById("sheetTitle");
const sheetDate = document.getElementById("sheetDate");
const sheetPromptText = document.getElementById("sheetPromptText");
const sheetCopyBtn = document.getElementById("sheetCopyBtn");
const sheetDownloadBtn = document.getElementById("sheetDownloadBtn");
const sheetShareBtn = document.getElementById("sheetShareBtn");
const closePromptSheetBtn = document.getElementById("closePromptSheetBtn");

const lightbox = document.getElementById("lightbox");
const lightboxImg = document.getElementById("lightboxImg");
const lightboxClose = document.getElementById("lightboxClose");
const toastContainer = document.getElementById("toastContainer");

function init() {
  if (!isSupabaseConfigured() || !supabase) {
    configBanner.classList.remove("hidden");
    loadingState.classList.add("hidden");
    emptyState.classList.remove("hidden");
    emptyTitle.textContent = "Supabase Not Configured";
    emptyDesc.textContent = "Update js/config.js with your Supabase URL and Anon Key.";
    bindEvents();
    return;
  }

  bindEvents();
  loadPublishedPhotos();
  subscribeToRealtimePhotos();
}

function bindEvents() {
  searchInput.addEventListener("input", (e) => {
    state.search = e.target.value.trim();
    clearSearchBtn.classList.toggle("hidden", state.search.length === 0);
    renderHomeGrid();
  });

  clearSearchBtn.addEventListener("click", () => {
    state.search = "";
    searchInput.value = "";
    clearSearchBtn.classList.add("hidden");
    renderHomeGrid();
    searchInput.focus();
  });

  resetSearchBtn.addEventListener("click", () => {
    state.search = "";
    state.category = "All";
    searchInput.value = "";
    clearSearchBtn.classList.add("hidden");
    renderCategoryFilters();
    renderHomeGrid();
  });

  retryBtn.addEventListener("click", () => {
    emptyState.classList.add("hidden");
    loadingState.classList.remove("hidden");
    loadPublishedPhotos();
  });

  openReelsModeBtn.addEventListener("click", () => {
    if (state.filteredPhotos.length > 0) {
      openReelsAt(0);
    }
  });

  backToHomeBtn.addEventListener("click", closeReelsToHome);

  window.addEventListener("popstate", () => {
    const photoId = new URLSearchParams(window.location.search).get("photo");
    if (photoId) {
      const idx = state.filteredPhotos.findIndex((p) => p.id === photoId);
      if (idx >= 0) {
        showReelsView(idx, false);
        return;
      }
    }
    showHomeView(false);
  });

  prevReelBtn.addEventListener("click", () => scrollToSlide(state.activeIndex - 1));
  nextReelBtn.addEventListener("click", () => scrollToSlide(state.activeIndex + 1));

  document.addEventListener("keydown", (e) => {
    if (!promptSheet.classList.contains("hidden") || !lightbox.classList.contains("hidden")) {
      if (e.key === "Escape") {
        closePromptSheet();
        closeLightbox();
      }
      return;
    }
    if (state.viewMode !== "reels") return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      scrollToSlide(state.activeIndex + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      scrollToSlide(state.activeIndex - 1);
    } else if (e.key === "Escape") {
      closeReelsToHome();
    }
  });

  closePromptSheetBtn.addEventListener("click", closePromptSheet);
  promptSheet.addEventListener("click", (e) => {
    if (e.target === promptSheet) closePromptSheet();
  });

  lightboxClose.addEventListener("click", closeLightbox);
  lightbox.addEventListener("click", (e) => {
    if (e.target === lightbox) closeLightbox();
  });
}

async function loadPublishedPhotos() {
  const { data, error } = await supabase
    .from("photos")
    .select("*")
    .eq("published", true)
    .order("created_at", { ascending: false });

  state.loaded = true;
  loadingState.classList.add("hidden");

  if (error) {
    console.error("Error loading photos:", error);
    homeGrid.classList.add("hidden");
    homeMeta.classList.add("hidden");
    emptyState.classList.remove("hidden");
    emptyTitle.textContent = "Unable to load gallery";
    emptyDesc.textContent = error.message || "Please check your Supabase configuration and RLS policies.";
    retryBtn.classList.remove("hidden");
    resetSearchBtn.classList.add("hidden");
    showToast("Failed to load gallery photos.", "error");
    return;
  }

  retryBtn.classList.add("hidden");
  state.photos = data || [];
  renderCategoryFilters();
  renderHomeGrid();

  if (state.targetPhotoId) {
    const idx = state.filteredPhotos.findIndex((p) => p.id === state.targetPhotoId);
    state.targetPhotoId = null;
    if (idx >= 0) {
      showReelsView(idx, false);
    }
  }
}

function subscribeToRealtimePhotos() {
  supabase
    .channel("public-photos-changes")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "photos" },
      () => {
        loadPublishedPhotos();
      }
    )
    .subscribe();
}

function renderCategoryFilters() {
  const categories = [...new Set(state.photos.map((p) => p.category).filter(Boolean))];
  if (categories.length === 0) {
    categoryBar.classList.add("hidden");
    categoryBar.innerHTML = "";
    return;
  }

  categoryBar.classList.remove("hidden");
  const list = ["All", ...categories];
  categoryBar.innerHTML = "";

  for (const cat of list) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `filter-pill${state.category === cat ? " active" : ""}`;
    btn.textContent = cat;
    btn.addEventListener("click", () => {
      state.category = cat;
      renderCategoryFilters();
      renderHomeGrid();
    });
    categoryBar.appendChild(btn);
  }
}

function getFilteredPhotos() {
  const term = state.search.toLowerCase();
  return state.photos.filter((photo) => {
    const matchesCat = state.category === "All" || photo.category === state.category;
    if (!matchesCat) return false;
    if (!term) return true;
    const title = (photo.title || "").toLowerCase();
    const prompt = (photo.prompt || "").toLowerCase();
    const category = (photo.category || "").toLowerCase();
    return title.includes(term) || prompt.includes(term) || category.includes(term);
  });
}

function renderHomeGrid() {
  if (!state.loaded) return;

  state.filteredPhotos = getFilteredPhotos();
  homeGrid.innerHTML = "";

  openReelsModeBtn.classList.toggle("hidden", state.filteredPhotos.length === 0);

  if (state.filteredPhotos.length === 0) {
    homeGrid.classList.add("hidden");
    homeMeta.classList.add("hidden");
    emptyState.classList.remove("hidden");

    if (state.photos.length === 0) {
      emptyTitle.textContent = "No published photos yet";
      emptyDesc.textContent = "Photos published from the Admin Panel will appear here.";
      resetSearchBtn.classList.add("hidden");
    } else {
      emptyTitle.textContent = "No matching photos";
      emptyDesc.textContent = "Try a different search keyword.";
      resetSearchBtn.classList.remove("hidden");
    }
    return;
  }

  emptyState.classList.add("hidden");
  homeMeta.classList.remove("hidden");
  homeCount.textContent = `${state.filteredPhotos.length} ${state.filteredPhotos.length === 1 ? "photo" : "photos"}`;
  homeGrid.classList.remove("hidden");

  state.filteredPhotos.forEach((photo, index) => {
    const card = document.createElement("article");
    card.className = "home-card";
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", `Open ${photo.title}`);

    card.innerHTML = `
      <div class="home-card-media">
        <img src="${escapeHtml(photo.image_url)}" alt="${escapeHtml(photo.title)}" loading="lazy" />
      </div>
      <h2 class="home-card-title">${escapeHtml(photo.title)}</h2>
    `;

    card.addEventListener("click", () => openReelsAt(index));
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openReelsAt(index);
      }
    });

    homeGrid.appendChild(card);
  });

  if (state.viewMode === "reels") {
    renderReelsFeed(state.activeIndex);
  }
}

function openReelsAt(index) {
  showReelsView(index, true);
}

function showReelsView(index, pushHistory = true) {
  state.viewMode = "reels";
  homeView.classList.add("hidden");
  reelsView.classList.remove("hidden");
  desktopNavArrows.classList.remove("hidden");

  renderReelsFeed(index);

  if (pushHistory && state.filteredPhotos[index]) {
    const url = new URL(window.location.href);
    url.searchParams.set("photo", state.filteredPhotos[index].id);
    window.history.pushState({ photoId: state.filteredPhotos[index].id }, "", url);
  }
}

function closeReelsToHome() {
  showHomeView(true);
}

function showHomeView(pushHistory = true) {
  state.viewMode = "home";
  if (state.observer) {
    state.observer.disconnect();
  }
  reelsView.classList.add("hidden");
  desktopNavArrows.classList.add("hidden");
  homeView.classList.remove("hidden");

  if (pushHistory) {
    const url = new URL(window.location.href);
    url.searchParams.delete("photo");
    window.history.pushState({}, "", url);
  }
}

function renderReelsFeed(startIndex = 0) {
  if (state.observer) {
    state.observer.disconnect();
  }

  reelsFeed.innerHTML = "";
  state.filteredPhotos.forEach((photo, index) => {
    reelsFeed.appendChild(createReelSlide(photo, index));
  });

  setupSlideObserver();
  scrollToSlide(startIndex, "auto");
  state.activeIndex = startIndex;
  preloadImageAt(startIndex + 1);
}

function createReelSlide(photo, index) {
  const slide = document.createElement("section");
  slide.className = "reel-slide";
  slide.dataset.index = String(index);

  const categoryBadge = photo.category
    ? `<span class="badge badge-accent">${escapeHtml(photo.category)}</span>`
    : "";

  slide.innerHTML = `
    <img
      class="reel-media"
      src="${escapeHtml(photo.image_url)}"
      alt="${escapeHtml(photo.title)}"
      loading="${index <= 1 ? "eager" : "lazy"}"
    />

    <div class="reel-bottom-scrim">
      <div class="reel-info">
        <div class="reel-badges">
          ${categoryBadge}
          <span class="badge badge-muted">${formatDate(photo.created_at)}</span>
        </div>
        <h2 class="reel-title">${escapeHtml(photo.title)}</h2>
        <p class="reel-prompt-preview">${escapeHtml(photo.prompt)}</p>
        <div class="reel-inline-actions">
          <button type="button" class="reel-chip-btn primary btn-copy-inline">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="9" y="9" width="13" height="13" rx="2" />
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            </svg>
            <span>Copy Prompt</span>
          </button>
          <button type="button" class="reel-chip-btn btn-full-prompt">
            <span>Full Prompt</span>
          </button>
        </div>
      </div>

      <div class="reel-rail">
        <button type="button" class="rail-btn btn-rail-copy" aria-label="Copy full prompt">
          <span class="rail-icon accent">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="9" y="9" width="13" height="13" rx="2" />
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            </svg>
          </span>
          <span>Copy</span>
        </button>

        <button type="button" class="rail-btn btn-rail-download" aria-label="Download photo">
          <span class="rail-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
          </span>
          <span>Save</span>
        </button>

        <button type="button" class="rail-btn btn-rail-prompt" aria-label="View full prompt">
          <span class="rail-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
            </svg>
          </span>
          <span>Prompt</span>
        </button>

        <button type="button" class="rail-btn btn-rail-zoom" aria-label="Full screen photo">
          <span class="rail-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="15 3 21 3 21 9" />
              <polyline points="9 21 3 21 3 15" />
              <line x1="21" y1="3" x2="14" y2="10" />
              <line x1="3" y1="21" x2="10" y2="14" />
            </svg>
          </span>
          <span>Zoom</span>
        </button>
      </div>
    </div>
  `;

  const imgEl = slide.querySelector(".reel-media");
  const copyInlineBtn = slide.querySelector(".btn-copy-inline");
  const fullPromptBtn = slide.querySelector(".btn-full-prompt");
  const railCopyBtn = slide.querySelector(".btn-rail-copy");
  const railDownloadBtn = slide.querySelector(".btn-rail-download");
  const railPromptBtn = slide.querySelector(".btn-rail-prompt");
  const railZoomBtn = slide.querySelector(".btn-rail-zoom");

  imgEl.addEventListener("click", () => slide.classList.toggle("fit-contain"));
  copyInlineBtn.addEventListener("click", () => copyPrompt(photo.prompt, copyInlineBtn));
  railCopyBtn.addEventListener("click", () => copyPrompt(photo.prompt, null));
  fullPromptBtn.addEventListener("click", () => openPromptSheet(photo));
  railPromptBtn.addEventListener("click", () => openPromptSheet(photo));
  railDownloadBtn.addEventListener("click", () => downloadPhoto(photo.image_url, photo.title, railDownloadBtn));
  railZoomBtn.addEventListener("click", () => openLightbox(photo.image_url, photo.title));

  return slide;
}

function setupSlideObserver() {
  state.observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          const idx = Number(entry.target.dataset.index);
          state.activeIndex = idx;
          preloadImageAt(idx + 1);
          preloadImageAt(idx + 2);
        }
      }
    },
    { root: reelsFeed, threshold: 0.6 }
  );

  reelsFeed.querySelectorAll(".reel-slide").forEach((slide) => {
    state.observer.observe(slide);
  });
}

function preloadImageAt(index) {
  const photo = state.filteredPhotos[index];
  if (!photo || !photo.image_url || state.preloadedUrls.has(photo.image_url)) return;
  state.preloadedUrls.add(photo.image_url);
  const img = new Image();
  img.src = photo.image_url;
}

function scrollToSlide(index, behavior = "smooth") {
  const slides = reelsFeed.querySelectorAll(".reel-slide");
  if (!slides.length) return;
  const clamped = Math.max(0, Math.min(index, slides.length - 1));
  slides[clamped].scrollIntoView({ behavior, block: "start" });
}

function openPromptSheet(photo) {
  sheetTitle.textContent = photo.title || "Full AI Prompt";
  sheetDate.textContent = formatDate(photo.created_at);
  sheetPromptText.textContent = photo.prompt || "";

  sheetCopyBtn.onclick = () => copyPrompt(photo.prompt, sheetCopyBtn);
  sheetDownloadBtn.onclick = () => downloadPhoto(photo.image_url, photo.title, sheetDownloadBtn);

  const shareUrl = `${window.location.origin}${window.location.pathname}?photo=${encodeURIComponent(photo.id)}`;
  sheetShareBtn.onclick = () => copyTextWithFeedback(shareUrl, null, "Direct photo link copied!");

  promptSheet.classList.remove("hidden");
}

function closePromptSheet() {
  promptSheet.classList.add("hidden");
}

function openLightbox(url, title) {
  lightboxImg.src = url;
  lightboxImg.alt = title || "AI Photo";
  lightbox.classList.remove("hidden");
}

function closeLightbox() {
  lightbox.classList.add("hidden");
  lightboxImg.src = "";
}

async function copyPrompt(promptText, buttonEl) {
  await copyTextWithFeedback(promptText, buttonEl, "Prompt copied to clipboard!");
}

async function copyTextWithFeedback(text, buttonEl, toastMessage) {
  let copied = false;

  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
    } catch {
      copied = false;
    }
  }

  if (!copied) {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.left = "-9999px";
    document.body.appendChild(textarea);
    textarea.select();
    try {
      copied = document.execCommand("copy");
    } catch {
      copied = false;
    }
    document.body.removeChild(textarea);
  }

  if (copied) {
    showToast(toastMessage, "success");
    if (buttonEl) {
      const labelSpan = buttonEl.querySelector("span");
      if (labelSpan) {
        const original = labelSpan.textContent;
        labelSpan.textContent = "Copied!";
        setTimeout(() => {
          labelSpan.textContent = original;
        }, 1600);
      }
    }
  } else {
    showToast("Could not copy automatically. Open Full Prompt to copy.", "error");
  }
}

async function downloadPhoto(imageUrl, title, buttonEl) {
  if (buttonEl) buttonEl.disabled = true;

  const cleanName = (title || "ai-photo")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "ai-photo";

  try {
    const response = await fetch(imageUrl, { mode: "cors" });
    if (!response.ok) throw new Error("Network response was not ok");

    const blob = await response.blob();
    const ext = getExtensionFromMime(blob.type) || "jpg";
    const blobUrl = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = `${cleanName}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    setTimeout(() => URL.revokeObjectURL(blobUrl), 2500);
    showToast("Photo download started!", "success");
  } catch (err) {
    console.warn("Download fallback:", err);
    const a = document.createElement("a");
    a.href = imageUrl;
    a.download = `${cleanName}.jpg`;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showToast("Opened photo for download.", "success");
  } finally {
    if (buttonEl) buttonEl.disabled = false;
  }
}

function getExtensionFromMime(mime) {
  if (!mime) return "";
  if (mime.includes("png")) return "png";
  if (mime.includes("webp")) return "webp";
  if (mime.includes("gif")) return "gif";
  if (mime.includes("avif")) return "avif";
  if (mime.includes("jpeg") || mime.includes("jpg")) return "jpg";
  return "";
}

function formatDate(isoString) {
  if (!isoString) return "Recently added";
  return new Date(isoString).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric"
  });
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function showToast(message, type = "success") {
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.textContent = message;
  toastContainer.appendChild(toast);
  setTimeout(() => {
    toast.remove();
  }, 3000);
}

init();
