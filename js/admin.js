import {
  supabase,
  ADMIN_USERNAME,
  ADMIN_EMAIL,
  IMAGEKIT_CONFIG,
  isSupabaseConfigured,
  isImageKitConfigured
} from "./config.js";

const state = {
  user: null,
  session: null,
  photos: [],
  filteredPhotos: [],
  filter: "all",
  search: "",
  activeIndex: 0,
  selectedFile: null,
  pendingDeletePhoto: null,
  preloadedUrls: new Set(),
  observer: null
};

// DOM Elements
const configBanner = document.getElementById("configBanner");
const loginScreen = document.getElementById("loginScreen");
const dashboardScreen = document.getElementById("dashboardScreen");
const loginForm = document.getElementById("loginForm");
const loginEmail = document.getElementById("loginEmail");
const loginPassword = document.getElementById("loginPassword");
const togglePasswordBtn = document.getElementById("togglePasswordBtn");
const loginError = document.getElementById("loginError");
const loginSubmitBtn = document.getElementById("loginSubmitBtn");

const logoutBtn = document.getElementById("logoutBtn");
const toggleAdminSearchBtn = document.getElementById("toggleAdminSearchBtn");
const adminSearchDrawer = document.getElementById("adminSearchDrawer");
const adminSearchInput = document.getElementById("adminSearchInput");
const clearAdminSearchBtn = document.getElementById("clearAdminSearchBtn");
const filterTabButtons = document.querySelectorAll("[data-filter]");

const statTotal = document.getElementById("statTotal");
const statPublished = document.getElementById("statPublished");
const statUnpublished = document.getElementById("statUnpublished");

const adminLoadingState = document.getElementById("adminLoadingState");
const adminEmptyState = document.getElementById("adminEmptyState");
const adminReelsFeed = document.getElementById("adminReelsFeed");
const adminDesktopNav = document.getElementById("adminDesktopNav");
const adminPrevBtn = document.getElementById("adminPrevBtn");
const adminNextBtn = document.getElementById("adminNextBtn");
const fabAddPhotoBtn = document.getElementById("fabAddPhotoBtn");

// Upload Sheet
const uploadSheet = document.getElementById("uploadSheet");
const closeUploadSheetBtn = document.getElementById("closeUploadSheetBtn");
const uploadForm = document.getElementById("uploadForm");
const dropzone = document.getElementById("dropzone");
const photoFileInput = document.getElementById("photoFileInput");
const uploadPreview = document.getElementById("uploadPreview");
const dropzonePlaceholder = document.getElementById("dropzonePlaceholder");
const selectedFileName = document.getElementById("selectedFileName");
const photoTitle = document.getElementById("photoTitle");
const photoPrompt = document.getElementById("photoPrompt");
const photoPublished = document.getElementById("photoPublished");
const uploadProgressWrap = document.getElementById("uploadProgressWrap");
const uploadProgressBar = document.getElementById("uploadProgressBar");
const uploadProgressText = document.getElementById("uploadProgressText");
const uploadSubmitBtn = document.getElementById("uploadSubmitBtn");

// Edit Sheet
const editSheet = document.getElementById("editSheet");
const closeEditSheetBtn = document.getElementById("closeEditSheetBtn");
const editForm = document.getElementById("editForm");
const editPhotoId = document.getElementById("editPhotoId");
const editFileInput = document.getElementById("editFileInput");
const editTitle = document.getElementById("editTitle");
const editPrompt = document.getElementById("editPrompt");
const editPublished = document.getElementById("editPublished");
const editProgressWrap = document.getElementById("editProgressWrap");
const editProgressBar = document.getElementById("editProgressBar");
const editProgressText = document.getElementById("editProgressText");
const saveEditBtn = document.getElementById("saveEditBtn");
const cancelEditBtn = document.getElementById("cancelEditBtn");

// Delete Sheet
const deleteSheet = document.getElementById("deleteSheet");
const deletePhotoName = document.getElementById("deletePhotoName");
const closeDeleteSheetBtn = document.getElementById("closeDeleteSheetBtn");
const cancelDeleteBtn = document.getElementById("cancelDeleteBtn");
const confirmDeleteBtn = document.getElementById("confirmDeleteBtn");

const toastContainer = document.getElementById("toastContainer");

async function init() {
  if (!isSupabaseConfigured() || !isImageKitConfigured()) {
    configBanner.classList.remove("hidden");
  }

  bindEvents();

  if (!supabase) return;

  const { data: { session } } = await supabase.auth.getSession();
  await handleAuthSession(session);

  supabase.auth.onAuthStateChange(async (_event, newSession) => {
    await handleAuthSession(newSession);
  });
}

async function handleAuthSession(session) {
  const user = session?.user ?? null;
  if (user && isAuthorizedAdmin(user)) {
    state.user = user;
    state.session = session;
    showDashboard();
  } else {
    if (user && !isAuthorizedAdmin(user)) {
      await supabase.auth.signOut();
      showLoginError("Access denied. This account is not an authorized administrator.");
    }
    state.user = null;
    state.session = null;
    showLogin();
  }
}

function isAuthorizedAdmin(user) {
  if (!user || !user.email) return false;
  return user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase();
}

function bindEvents() {
  togglePasswordBtn.addEventListener("click", () => {
    const isHidden = loginPassword.type === "password";
    loginPassword.type = isHidden ? "text" : "password";
    togglePasswordBtn.setAttribute("aria-label", isHidden ? "Hide password" : "Show password");
  });

  loginForm.addEventListener("submit", handleLogin);
  logoutBtn.addEventListener("click", handleLogout);

  toggleAdminSearchBtn.addEventListener("click", () => {
    const isHidden = adminSearchDrawer.classList.toggle("hidden");
    toggleAdminSearchBtn.setAttribute("aria-expanded", String(!isHidden));
    if (!isHidden) adminSearchInput.focus();
  });

  adminSearchInput.addEventListener("input", (e) => {
    state.search = e.target.value.trim().toLowerCase();
    clearAdminSearchBtn.classList.toggle("hidden", state.search.length === 0);
    renderAdminFeed();
  });

  clearAdminSearchBtn.addEventListener("click", () => {
    state.search = "";
    adminSearchInput.value = "";
    clearAdminSearchBtn.classList.add("hidden");
    renderAdminFeed();
    adminSearchInput.focus();
  });

  filterTabButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      filterTabButtons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.filter = btn.dataset.filter;
      renderAdminFeed();
    });
  });

  adminPrevBtn.addEventListener("click", () => scrollToSlide(state.activeIndex - 1));
  adminNextBtn.addEventListener("click", () => scrollToSlide(state.activeIndex + 1));

  document.addEventListener("keydown", (e) => {
    if (dashboardScreen.classList.contains("hidden")) return;
    if (
      !uploadSheet.classList.contains("hidden") ||
      !editSheet.classList.contains("hidden") ||
      !deleteSheet.classList.contains("hidden")
    ) {
      if (e.key === "Escape") {
        closeUploadSheet();
        closeEditSheet();
        closeDeleteSheet();
      }
      return;
    }
    if (document.activeElement === adminSearchInput) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      scrollToSlide(state.activeIndex + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      scrollToSlide(state.activeIndex - 1);
    }
  });

  // Upload Sheet
  fabAddPhotoBtn.addEventListener("click", openUploadSheet);
  closeUploadSheetBtn.addEventListener("click", closeUploadSheet);
  uploadSheet.addEventListener("click", (e) => {
    if (e.target === uploadSheet) closeUploadSheet();
  });

  dropzone.addEventListener("click", () => photoFileInput.click());
  dropzone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      photoFileInput.click();
    }
  });

  dropzone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropzone.classList.add("dragover");
  });

  dropzone.addEventListener("dragleave", () => {
    dropzone.classList.remove("dragover");
  });

  dropzone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropzone.classList.remove("dragover");
    const file = e.dataTransfer?.files?.[0];
    if (file) handleFileSelection(file);
  });

  photoFileInput.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (file) handleFileSelection(file);
  });

  uploadForm.addEventListener("submit", handleUploadSubmit);

  // Edit Sheet
  editForm.addEventListener("submit", handleEditSubmit);
  closeEditSheetBtn.addEventListener("click", closeEditSheet);
  cancelEditBtn.addEventListener("click", closeEditSheet);
  editSheet.addEventListener("click", (e) => {
    if (e.target === editSheet) closeEditSheet();
  });

  // Delete Sheet
  closeDeleteSheetBtn.addEventListener("click", closeDeleteSheet);
  cancelDeleteBtn.addEventListener("click", closeDeleteSheet);
  confirmDeleteBtn.addEventListener("click", handleConfirmDelete);
  deleteSheet.addEventListener("click", (e) => {
    if (e.target === deleteSheet) closeDeleteSheet();
  });
}

async function handleLogin(e) {
  e.preventDefault();
  hideLoginError();

  if (!isSupabaseConfigured() || !supabase) {
    showLoginError("Please configure Supabase URL and Anon Key in js/config.js first.");
    return;
  }

  const identifier = loginEmail.value.trim();
  const password = loginPassword.value;

  if (!identifier || !password) {
    showLoginError("Please enter both admin username and password.");
    return;
  }

  let emailToSignIn = identifier;
  if (!identifier.includes("@")) {
    if (identifier !== ADMIN_USERNAME) {
      showLoginError("Invalid admin username or password.");
      return;
    }
    emailToSignIn = ADMIN_EMAIL;
  } else if (identifier.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
    showLoginError("Access denied. Only the authorized admin can sign in.");
    return;
  }

  loginSubmitBtn.disabled = true;
  loginSubmitBtn.textContent = "Signing in...";

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: emailToSignIn,
      password
    });

    if (error) {
      showLoginError(error.message || "Invalid admin credentials.");
      return;
    }

    if (!isAuthorizedAdmin(data.user)) {
      await supabase.auth.signOut();
      showLoginError("Access denied. Only the authorized admin can sign in.");
    }
  } catch (err) {
    console.error("Login error:", err);
    showLoginError("Sign in failed. Check your network and Supabase settings.");
  } finally {
    loginSubmitBtn.disabled = false;
    loginSubmitBtn.textContent = "Sign In to Dashboard";
  }
}

async function handleLogout() {
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) {
    showToast("Failed to sign out.", "error");
    return;
  }
  showToast("Signed out.", "success");
}

function showLogin() {
  dashboardScreen.classList.add("hidden");
  adminDesktopNav.classList.add("hidden");
  loginScreen.classList.remove("hidden");
}

function showDashboard() {
  loginScreen.classList.add("hidden");
  dashboardScreen.classList.remove("hidden");
  loadAllPhotos();
}

async function loadAllPhotos() {
  adminLoadingState.classList.remove("hidden");
  adminReelsFeed.classList.add("hidden");
  adminEmptyState.classList.add("hidden");

  const { data, error } = await supabase
    .from("photos")
    .select("*")
    .order("created_at", { ascending: false });

  adminLoadingState.classList.add("hidden");

  if (error) {
    console.error("Admin load error:", error);
    showToast(error.message || "Error loading photos.", "error");
    return;
  }

  state.photos = data || [];
  updateStats();
  renderAdminFeed();
}

function updateStats() {
  const total = state.photos.length;
  const published = state.photos.filter((p) => p.published === true).length;
  const unpublished = total - published;

  statTotal.textContent = String(total);
  statPublished.textContent = String(published);
  statUnpublished.textContent = String(unpublished);
}

function renderAdminFeed() {
  if (state.observer) {
    state.observer.disconnect();
  }

  state.filteredPhotos = state.photos.filter((photo) => {
    if (state.filter === "published" && !photo.published) return false;
    if (state.filter === "unpublished" && photo.published) return false;
    if (state.search) {
      const haystack = `${photo.title || ""} ${photo.prompt || ""}`.toLowerCase();
      if (!haystack.includes(state.search)) return false;
    }
    return true;
  });

  adminReelsFeed.innerHTML = "";

  if (state.filteredPhotos.length === 0) {
    adminReelsFeed.classList.add("hidden");
    adminDesktopNav.classList.add("hidden");
    adminEmptyState.classList.remove("hidden");
    return;
  }

  adminEmptyState.classList.add("hidden");
  adminReelsFeed.classList.remove("hidden");
  adminDesktopNav.classList.remove("hidden");

  state.filteredPhotos.forEach((photo, index) => {
    adminReelsFeed.appendChild(createAdminSlide(photo, index));
  });

  setupSlideObserver();
  state.activeIndex = 0;
  preloadImageAt(1);
}

function createAdminSlide(photo, index) {
  const slide = document.createElement("section");
  slide.className = "reel-slide";
  slide.dataset.index = String(index);

  const statusBadge = photo.published
    ? `<span class="badge badge-success">Published</span>`
    : `<span class="badge badge-warning">Unpublished</span>`;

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
          ${statusBadge}
        </div>
        <h2 class="reel-title">${escapeHtml(photo.title)}</h2>
        <p class="reel-prompt-preview">${escapeHtml(photo.prompt)}</p>
      </div>

      <div class="reel-rail">
        <button type="button" class="rail-btn btn-toggle-pub" aria-label="${photo.published ? "Unpublish" : "Publish"}">
          <span class="rail-icon ${photo.published ? "warning" : "success"}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </span>
          <span>${photo.published ? "Hide" : "Publish"}</span>
        </button>

        <button type="button" class="rail-btn btn-edit" aria-label="Edit photo and prompt">
          <span class="rail-icon accent">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5Z" />
            </svg>
          </span>
          <span>Edit</span>
        </button>

        <button type="button" class="rail-btn btn-delete" aria-label="Delete photo">
          <span class="rail-icon danger">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
            </svg>
          </span>
          <span>Delete</span>
        </button>
      </div>
    </div>
  `;

  const imgEl = slide.querySelector(".reel-media");
  imgEl.addEventListener("click", () => slide.classList.toggle("fit-contain"));

  slide.querySelector(".btn-toggle-pub").addEventListener("click", () => togglePublish(photo));
  slide.querySelector(".btn-edit").addEventListener("click", () => openEditSheet(photo));
  slide.querySelector(".btn-delete").addEventListener("click", () => openDeleteSheet(photo));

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
        }
      }
    },
    { root: adminReelsFeed, threshold: 0.6 }
  );

  adminReelsFeed.querySelectorAll(".reel-slide").forEach((slide) => {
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
  const slides = adminReelsFeed.querySelectorAll(".reel-slide");
  if (!slides.length) return;
  const clamped = Math.max(0, Math.min(index, slides.length - 1));
  slides[clamped].scrollIntoView({ behavior, block: "start" });
}

function openUploadSheet() {
  uploadSheet.classList.remove("hidden");
}

function closeUploadSheet() {
  uploadSheet.classList.add("hidden");
}

function handleFileSelection(file) {
  if (!file.type.startsWith("image/")) {
    showToast("Please select a valid image file.", "error");
    return;
  }
  if (file.size > 15 * 1024 * 1024) {
    showToast("Image must be smaller than 15 MB.", "error");
    return;
  }

  state.selectedFile = file;
  const reader = new FileReader();
  reader.onload = (e) => {
    uploadPreview.src = e.target.result;
    uploadPreview.classList.remove("hidden");
    dropzonePlaceholder.classList.add("hidden");
    selectedFileName.textContent = `${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB)`;
    selectedFileName.classList.remove("hidden");
  };
  reader.readAsDataURL(file);
}

async function handleUploadSubmit(e) {
  e.preventDefault();

  if (!isImageKitConfigured()) {
    showToast("Please configure ImageKit settings in js/config.js first.", "error");
    return;
  }

  if (!state.selectedFile) {
    showToast("Please choose a photo to upload.", "error");
    return;
  }

  const title = photoTitle.value.trim();
  const prompt = photoPrompt.value.trim();
  const published = photoPublished.checked;

  if (!title || !prompt) {
    showToast("Please enter both a photo title and AI prompt.", "error");
    return;
  }

  uploadSubmitBtn.disabled = true;
  uploadSubmitBtn.textContent = "Uploading to ImageKit...";
  uploadProgressWrap.classList.remove("hidden");
  updateProgress(uploadProgressBar, uploadProgressText, 0);

  try {
    const { imageUrl, fileId } = await uploadToImageKit(
      state.selectedFile,
      (pct) => updateProgress(uploadProgressBar, uploadProgressText, pct)
    );

    const { error } = await supabase.from("photos").insert({
      title,
      prompt,
      image_url: imageUrl,
      imagekit_file_id: fileId,
      published
    });

    if (error) throw error;

    resetUploadForm();
    closeUploadSheet();
    await loadAllPhotos();
    showToast(
      published ? "Photo uploaded and published!" : "Photo saved as draft.",
      "success"
    );
  } catch (err) {
    console.error("Upload failed:", err);
    showToast(err.message || "Upload failed.", "error");
  } finally {
    uploadSubmitBtn.disabled = false;
    uploadSubmitBtn.textContent = "Upload & Save Photo";
    uploadProgressWrap.classList.add("hidden");
  }
}

function resetUploadForm() {
  uploadForm.reset();
  state.selectedFile = null;
  uploadPreview.src = "";
  uploadPreview.classList.add("hidden");
  dropzonePlaceholder.classList.remove("hidden");
  selectedFileName.classList.add("hidden");
  photoPublished.checked = true;
}

async function uploadToImageKit(file, onProgress) {
  const { data: { session } } = await supabase.auth.getSession();
  const accessToken = session?.access_token;
  if (!accessToken) {
    throw new Error("Admin session expired. Please sign in again.");
  }

  const authResponse = await fetch(IMAGEKIT_CONFIG.authEndpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json"
    }
  });

  if (!authResponse.ok) {
    const errText = await authResponse.text();
    throw new Error(`ImageKit auth failed: ${errText || authResponse.status}`);
  }

  const { token, expire, signature } = await authResponse.json();

  return new Promise((resolve, reject) => {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const formData = new FormData();
    formData.append("file", file);
    formData.append("fileName", `${Date.now()}_${safeName}`);
    formData.append("publicKey", IMAGEKIT_CONFIG.publicKey);
    formData.append("signature", signature);
    formData.append("expire", String(expire));
    formData.append("token", token);
    formData.append("folder", "/ai-photos");

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "https://upload.imagekit.io/api/v1/files/upload");

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        const pct = Math.round((event.loaded / event.total) * 100);
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const result = JSON.parse(xhr.responseText);
          resolve({
            imageUrl: result.url,
            fileId: result.fileId
          });
        } catch {
          reject(new Error("Invalid response from ImageKit."));
        }
      } else {
        reject(new Error(`ImageKit upload error (${xhr.status}): ${xhr.responseText}`));
      }
    };

    xhr.onerror = () => reject(new Error("Network error while uploading to ImageKit."));
    xhr.send(formData);
  });
}

async function deleteFromImageKit(fileId, imageUrl) {
  if (!fileId && !imageUrl) return;
  const { data: { session } } = await supabase.auth.getSession();
  const accessToken = session?.access_token;
  if (!accessToken) {
    throw new Error("Admin session expired. Please sign in again.");
  }

  const res = await fetch(IMAGEKIT_CONFIG.authEndpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ action: "delete", fileId, imageUrl })
  });

  if (!res.ok && res.status !== 404) {
    const errText = await res.text();
    throw new Error(`ImageKit delete failed: ${errText || res.status}`);
  }

  if (res.ok) {
    const data = await res.json().catch(() => ({}));
    if (!data.deleted) {
      throw new Error("Re-deploy imagekit-auth Edge Function in Supabase Dashboard to enable ImageKit delete.");
    }
  }
}

async function togglePublish(photo) {
  const { error } = await supabase
    .from("photos")
    .update({
      published: !photo.published,
      updated_at: new Date().toISOString()
    })
    .eq("id", photo.id);

  if (error) {
    console.error("Toggle publish error:", error);
    showToast(error.message || "Failed to update publish status.", "error");
    return;
  }

  await loadAllPhotos();
  showToast(
    !photo.published ? "Photo published to gallery!" : "Photo unpublished.",
    "success"
  );
}

function openEditSheet(photo) {
  editPhotoId.value = photo.id;
  editTitle.value = photo.title || "";
  editPrompt.value = photo.prompt || "";
  editPublished.checked = Boolean(photo.published);
  editFileInput.value = "";
  editProgressWrap.classList.add("hidden");
  editSheet.classList.remove("hidden");
}

function closeEditSheet() {
  editSheet.classList.add("hidden");
}

async function handleEditSubmit(e) {
  e.preventDefault();

  const id = editPhotoId.value;
  const existing = state.photos.find((p) => p.id === id);
  const title = editTitle.value.trim();
  const prompt = editPrompt.value.trim();
  const published = editPublished.checked;
  const replacementFile = editFileInput.files?.[0];

  if (!title || !prompt) {
    showToast("Title and prompt cannot be empty.", "error");
    return;
  }

  saveEditBtn.disabled = true;
  saveEditBtn.textContent = "Saving...";

  try {
    const updates = {
      title,
      prompt,
      published,
      updated_at: new Date().toISOString()
    };

    if (replacementFile) {
      if (!replacementFile.type.startsWith("image/") || replacementFile.size > 15 * 1024 * 1024) {
        showToast("Replacement must be an image under 15 MB.", "error");
        saveEditBtn.disabled = false;
        saveEditBtn.textContent = "Save Changes";
        return;
      }

      editProgressWrap.classList.remove("hidden");
      const { imageUrl, fileId } = await uploadToImageKit(
        replacementFile,
        (pct) => updateProgress(editProgressBar, editProgressText, pct)
      );
      updates.image_url = imageUrl;
      updates.imagekit_file_id = fileId;

      if (existing?.imagekit_file_id || existing?.image_url) {
        deleteFromImageKit(existing.imagekit_file_id, existing.image_url).catch((err) =>
          console.warn("Could not delete old ImageKit file:", err)
        );
      }
    }

    const { error } = await supabase
      .from("photos")
      .update(updates)
      .eq("id", id);

    if (error) throw error;

    closeEditSheet();
    await loadAllPhotos();
    showToast("Photo updated!", "success");
  } catch (err) {
    console.error("Edit failed:", err);
    showToast(err.message || "Failed to save changes.", "error");
  } finally {
    saveEditBtn.disabled = false;
    saveEditBtn.textContent = "Save Changes";
    editProgressWrap.classList.add("hidden");
  }
}

function openDeleteSheet(photo) {
  state.pendingDeletePhoto = photo;
  deletePhotoName.textContent = photo.title || "this photo";
  deleteSheet.classList.remove("hidden");
}

function closeDeleteSheet() {
  state.pendingDeletePhoto = null;
  deleteSheet.classList.add("hidden");
}

async function handleConfirmDelete() {
  const photo = state.pendingDeletePhoto;
  if (!photo) return;

  confirmDeleteBtn.disabled = true;
  confirmDeleteBtn.textContent = "Deleting...";

  try {
    await deleteFromImageKit(photo.imagekit_file_id, photo.image_url);

    const { error } = await supabase
      .from("photos")
      .delete()
      .eq("id", photo.id);

    if (error) throw error;

    closeDeleteSheet();
    await loadAllPhotos();
    showToast("Photo deleted from gallery & ImageKit.", "success");
  } catch (err) {
    console.error("Delete failed:", err);
    showToast(err.message || "Failed to delete photo.", "error");
  } finally {
    confirmDeleteBtn.disabled = false;
    confirmDeleteBtn.textContent = "Delete";
  }
}

function updateProgress(barEl, textEl, pct) {
  barEl.style.width = `${pct}%`;
  textEl.textContent = `${pct}%`;
}

function showLoginError(msg) {
  loginError.textContent = msg;
  loginError.classList.remove("hidden");
}

function hideLoginError() {
  loginError.textContent = "";
  loginError.classList.add("hidden");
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
