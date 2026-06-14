// qr-scanner.js - Client-side QR code scanner for reihan.org
// Uses jsQR (loaded separately via <script> tag).

const fileInput = document.getElementById("fileInput");
const drop = document.getElementById("drop");
const status = document.getElementById("status");
const resultEl = document.getElementById("result");
const openBtn = document.getElementById("openBtn");
const copyBtn = document.getElementById("copyBtn");
const saveBtn = document.getElementById("saveBtn");
const cameraBtn = document.getElementById("cameraBtn");
const historyEl = document.getElementById("history");
const clearHistoryBtn = document.getElementById("clearHistory");
const autoSaveChk = document.getElementById("autoSave");
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

// Camera Modal Elements
const cameraModal = document.getElementById("cameraModal");
const closeModal = document.getElementById("closeModal");
const video = document.getElementById("video");
const overlay = document.getElementById("overlay");
const octx = overlay.getContext("2d");

let stream = null;
let scanning = false;

const STORAGE_KEY = "qr_history";

// --- History management ---

function loadHistory() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveHistory(arr) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(arr));
}

function renderHistory() {
  const items = loadHistory();
  historyEl.innerHTML = "";

  if (!items.length) {
    historyEl.innerHTML = "<li><em>no scans yet</em></li>";
    return;
  }

  items
    .slice()
    .reverse()
    .forEach((item) => {
      const li = document.createElement("li");
      const text =
        item.text.length > 50 ? item.text.substring(0, 50) + "..." : item.text;

      const textSpan = document.createElement("span");
      textSpan.textContent = text;
      textSpan.title = item.text;

      const time = document.createElement("small");
      time.textContent = " - " + new Date(item.ts).toLocaleString();

      const actions = document.createElement("div");
      actions.innerHTML =
        `<button onclick="copyText('${item.text.replace(/'/g, "\\'")}')">copy</button> ` +
        `<button onclick="openLink('${item.text.replace(/'/g, "\\'")}')">open</button>`;

      li.append(textSpan, time, actions);
      historyEl.appendChild(li);
    });
}

function addToHistory(text) {
  const arr = loadHistory();
  arr.push({
    text,
    ts: Date.now(),
    id: Date.now() + Math.random().toString(36).substr(2, 9),
  });
  saveHistory(arr);
  renderHistory();
}

// --- Status & result handling ---

function updateStatus(msg) {
  status.textContent = msg;
}

function handleDecoded(text) {
  updateStatus("qr code decoded");
  resultEl.textContent = text;
  openBtn.disabled = false;
  copyBtn.disabled = false;
  saveBtn.disabled = false;

  if (autoSaveChk.checked) {
    addToHistory(text);
  }

  openBtn.onclick = () => {
    let url = text;
    if (!/^https?:\/\//i.test(url) && /^[\w-]+\.[\w.-]+/.test(url)) {
      url = "https://" + url;
    }
    try {
      new URL(url);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch {
      alert("not a valid url: " + text);
    }
  };

  copyBtn.onclick = async () => {
    try {
      await navigator.clipboard.writeText(text);
      updateStatus("copied to clipboard");
    } catch {
      prompt("copy this text:", text);
    }
  };

  saveBtn.onclick = () => {
    addToHistory(text);
    alert("saved to history");
  };
}

// --- Image decoding ---

function decodeImage(img) {
  canvas.width = img.width;
  canvas.height = img.height;
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, img.width, img.height);
  const code = jsQR(data.data, data.width, data.height);

  if (code && code.data) {
    handleDecoded(code.data);
    return true;
  } else {
    updateStatus("no qr code found in image");
    resultEl.textContent = "-";
    openBtn.disabled = copyBtn.disabled = saveBtn.disabled = true;
    return false;
  }
}

// --- Camera ---

async function startCamera() {
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment" },
    });
    video.srcObject = stream;
    video.setAttribute("playsinline", true);
    video.play();
    scanning = true;
    cameraModal.style.display = "flex";
    requestAnimationFrame(tick);
  } catch (err) {
    console.error(err);
    alert("could not access camera: " + err.message);
  }
}

function stopCamera() {
  scanning = false;
  if (stream) {
    stream.getTracks().forEach((track) => track.stop());
  }
  cameraModal.style.display = "none";
}

function tick() {
  if (!scanning) return;

  if (video.readyState === video.HAVE_ENOUGH_DATA) {
    overlay.height = video.videoHeight;
    overlay.width = video.videoWidth;

    canvas.height = video.videoHeight;
    canvas.width = video.videoWidth;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const code = jsQR(imageData.data, imageData.width, imageData.height, {
      inversionAttempts: "dontInvert",
    });

    octx.clearRect(0, 0, overlay.width, overlay.height);

    if (code) {
      drawLine(
        code.location.topLeftCorner,
        code.location.topRightCorner,
        "#89B482",
      );
      drawLine(
        code.location.topRightCorner,
        code.location.bottomRightCorner,
        "#89B482",
      );
      drawLine(
        code.location.bottomRightCorner,
        code.location.bottomLeftCorner,
        "#89B482",
      );
      drawLine(
        code.location.bottomLeftCorner,
        code.location.topLeftCorner,
        "#89B482",
      );

      handleDecoded(code.data);
      stopCamera();
      return;
    }
  }
  requestAnimationFrame(tick);
}

function drawLine(begin, end, color) {
  octx.beginPath();
  octx.moveTo(begin.x, begin.y);
  octx.lineTo(end.x, end.y);
  octx.lineWidth = 4;
  octx.strokeStyle = color;
  octx.stroke();
}

// --- File input handling ---

function processFile(file) {
  if (!file || !file.type.startsWith("image/")) {
    updateStatus("please select an image file");
    return;
  }

  updateStatus("processing image...");
  const reader = new FileReader();

  reader.onload = (e) => {
    const img = new Image();

    img.onload = () => {
      decodeImage(img);
    };

    img.onerror = () => {
      updateStatus("failed to load image");
    };

    img.src = e.target.result;
  };

  reader.onerror = () => {
    updateStatus("failed to read file");
  };

  reader.readAsDataURL(file);
}

// --- Global helpers (exposed for inline onclick handlers) ---

window.copyText = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    updateStatus("copied to clipboard");
  } catch {
    prompt("copy this text:", text);
  }
};

window.openLink = (text) => {
  let url = text;
  if (!/^https?:\/\//i.test(url) && /^[\w-]+\.[\w.-]+/.test(url)) {
    url = "https://" + url;
  }
  try {
    new URL(url);
    window.open(url, "_blank", "noopener,noreferrer");
  } catch {
    alert("not a valid url: " + text);
  }
};

// --- Event bindings ---

cameraBtn.onclick = startCamera;
closeModal.onclick = stopCamera;

fileInput.onchange = (e) => {
  const f = e.target.files[0];
  if (f) processFile(f);
  fileInput.value = "";
};

drop.ondragover = (e) => {
  e.preventDefault();
  drop.innerHTML = "<p>release to scan image</p>";
};

drop.ondragleave = (e) => {
  e.preventDefault();
  drop.innerHTML =
    "<p>drop image here</p><small>supports: png, jpg, gif, webp</small>";
};

drop.ondrop = (e) => {
  e.preventDefault();
  drop.innerHTML =
    "<p>drop image here</p><small>supports: png, jpg, gif, webp</small>";
  const f = e.dataTransfer.files[0];
  if (f) processFile(f);
};

drop.onclick = () => {
  fileInput.click();
};

window.onpaste = (e) => {
  const items = e.clipboardData.items;
  for (const it of items) {
    if (it.type.includes("image")) {
      processFile(it.getAsFile());
      e.preventDefault();
      return;
    }
  }
  updateStatus("clipboard doesn't contain an image");
};

clearHistoryBtn.onclick = () => {
  if (confirm("clear all scan history?")) {
    localStorage.removeItem(STORAGE_KEY);
    renderHistory();
    updateStatus("history cleared");
  }
};

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && scanning) {
    stopCamera();
  }
});

// --- Init ---

renderHistory();
updateStatus("ready! open, drop, or paste an image");
openBtn.disabled = copyBtn.disabled = saveBtn.disabled = true;
