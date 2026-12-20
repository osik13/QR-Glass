'use strict';

const image = document.getElementById('qr-image');
const status = document.getElementById('status');
const source = document.getElementById('source');
const editor = document.getElementById('editor');
const input = document.getElementById('custom-value');
const modeLabel = document.getElementById('mode-label');
const switchMode = document.getElementById('switch-mode');
const switchLabel = document.getElementById('switch-label');
const switchArrow = document.getElementById('switch-arrow');
const saveHint = document.getElementById('save-hint');
const saveMenu = document.getElementById('save-menu');
const saveImage = document.getElementById('save-image');

const canvas = document.createElement('canvas');
let tabUrl = '';
let customMode = false;
let tabLoaded = false;

function showStatus(message) {
  image.hidden = true;
  image.removeAttribute('src');
  saveImage.removeAttribute('href');
  saveHint.hidden = true;
  status.textContent = message;
  status.hidden = false;
}

function render() {
  closeSaveMenu();
  const value = customMode ? input.value : tabUrl;
  source.hidden = customMode || !tabUrl;
  source.textContent = tabUrl;
  source.title = tabUrl;

  if (!value) {
    if (customMode) {
      showStatus('Вставьте ссылку или введите текст, чтобы создать QR-код.');
    } else {
      showStatus(tabLoaded ? 'Адрес вкладки недоступен. Вставьте свою ссылку или текст.' : 'Готовим QR-код…');
    }
    return;
  }

  let code;
  try {
    // QR version 40 holds at most 7089 characters, in numeric mode.
    if (value.length > 7089) {
      throw new RangeError();
    }
    try {
      code = QRCode.create(value, { errorCorrectionLevel: 'M' });
    } catch {
      code = QRCode.create(value, { errorCorrectionLevel: 'L' });
    }
  } catch {
    showStatus('Эти данные не помещаются в QR-код. Попробуйте сократить ссылку или текст.');
    return;
  }

  const margin = 4;
  const size = code.modules.size;
  const scale = Math.ceil(1024 / (size + margin * 2));
  canvas.width = canvas.height = (size + margin * 2) * scale;
  const context = canvas.getContext('2d');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#000000';
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      if (code.modules.get(row, column)) {
        context.fillRect((column + margin) * scale, (row + margin) * scale, scale, scale);
      }
    }
  }

  const png = canvas.toDataURL('image/png');
  image.src = png;
  saveImage.href = png;
  image.hidden = false;
  status.hidden = true;
  status.textContent = '';
  saveHint.hidden = false;
}

function closeSaveMenu(restoreFocus = false) {
  if (saveMenu.hidden) {
    return;
  }
  saveMenu.hidden = true;
  if (restoreFocus) {
    image.focus();
  }
}

function openSaveMenu(x, y) {
  saveMenu.hidden = false;
  const { offsetWidth: width, offsetHeight: height } = saveMenu;
  saveMenu.style.left = `${Math.max(6, Math.min(x, document.documentElement.clientWidth - width - 6))}px`;
  saveMenu.style.top = `${Math.max(6, Math.min(y, document.documentElement.clientHeight - height - 6))}px`;
  saveImage.focus({ preventScroll: true });
}

switchMode.addEventListener('click', () => {
  customMode = !customMode;
  editor.hidden = !customMode;
  switchMode.setAttribute('aria-expanded', String(customMode));
  modeLabel.textContent = customMode ? 'Свой QR-код' : 'Текущая страница';
  switchLabel.textContent = customMode ? 'Текущая страница' : 'Другая ссылка';
  switchArrow.textContent = customMode ? '↶' : '↗';
  render();
  if (customMode) {
    input.focus();
  }
});

input.addEventListener('input', render);
image.addEventListener('contextmenu', event => {
  event.preventDefault();
  openSaveMenu(event.clientX, event.clientY);
});
image.addEventListener('keydown', event => {
  if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
    event.preventDefault();
    const { left, bottom } = image.getBoundingClientRect();
    openSaveMenu(left + 8, bottom - 30);
  }
});
document.addEventListener('pointerdown', event => {
  if (!saveMenu.contains(event.target)) {
    closeSaveMenu();
  }
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !saveMenu.hidden) {
    event.preventDefault();
    closeSaveMenu(true);
  }
});
saveImage.addEventListener('click', () => closeSaveMenu(true));

async function loadTab() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    tabUrl = tab?.url ?? '';
  } finally {
    tabLoaded = true;
    if (!customMode) {
      render();
    }
  }
}

loadTab().catch(error => console.warn('Could not read the active tab URL.', error));
