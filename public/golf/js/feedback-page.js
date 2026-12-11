import { FEEDBACK_PHOTO_ACCEPT, MAX_FEEDBACK_PHOTOS, prepareFeedbackPhoto } from './feedback-photo.js';

const form = document.getElementById('fb-form');
const fields = document.getElementById('fb-fields');
const fileInput = document.getElementById('fb-files');
const fileList = document.getElementById('fb-file-list');
const viewChoice = document.getElementById('fb-view-choice');
const consent = document.getElementById('fb-consent');
const sendButton = document.getElementById('fb-submit');
const status = document.getElementById('fb-status');
const receipt = document.getElementById('fb-receipt');
const receiptTitle = document.getElementById('fb-receipt-title');
const kind = form.elements.namedItem('kind');
const place = form.elements.namedItem('place');
const message = form.elements.namedItem('message');
const view = form.elements.namedItem('view');
const permission = form.elements.namedItem('photoConsent');
const query = new URLSearchParams(location.search);
const photos = [];
const kinds = new Set(['idea', 'bug', 'map']);
let processing = false;
let sending = false;
let submissionId = null;
let invalidField = null;

function showStatus(text, error = false, field = null) {
  invalidField?.removeAttribute('aria-invalid');
  invalidField = field;
  invalidField?.setAttribute('aria-invalid', 'true');
  status.textContent = text;
  status.classList.toggle('fb-error', error);
}

function prefill() {
  if (kinds.has(query.get('kind'))) kind.value = query.get('kind');
  place.value = (query.get('place') ?? '').slice(0, place.maxLength);
}

function updatePhotoFields() {
  const hasPhotos = photos.length > 0;
  fileInput.disabled = processing || photos.length >= MAX_FEEDBACK_PHOTOS;
  sendButton.disabled = processing || sending;
  sendButton.textContent = sending ? 'Sending…' : 'Send feedback';
  fileList.hidden = !hasPhotos;
  consent.hidden = !hasPhotos;
  viewChoice.hidden = !hasPhotos;
  place.setAttribute('aria-required', String(hasPhotos));
  permission.required = hasPhotos;
  if (!hasPhotos) {
    permission.checked = false;
    view.value = '';
  }
}

function removePhoto(photo) {
  const index = photos.indexOf(photo);
  if (index === -1) return;
  photos.splice(index, 1);
  URL.revokeObjectURL(photo.url);
  photo.row.remove();
  submissionId = null;
  updatePhotoFields();
}

function showPhoto(blob, name) {
  const photo = { blob, url: URL.createObjectURL(blob) };
  photo.row = document.createElement('li');
  const preview = document.createElement('img');
  preview.src = photo.url;
  preview.alt = '';
  const description = document.createElement('div');
  const title = document.createElement('strong');
  title.textContent = name || 'Reference photo';
  const size = document.createElement('small');
  size.textContent = `${Math.max(1, Math.round(blob.size / 1024)).toLocaleString()} KB`;
  description.append(title, size);
  const remove = document.createElement('button');
  remove.className = 'btn small';
  remove.type = 'button';
  remove.textContent = 'Remove';
  remove.setAttribute('aria-label', `Remove ${title.textContent}`);
  remove.addEventListener('click', () => {
    const index = photos.indexOf(photo);
    removePhoto(photo);
    (photos[index]?.row.querySelector('button') ?? photos[index - 1]?.row.querySelector('button') ?? fileInput).focus();
    showStatus(photos.length ? `${photos.length} of ${MAX_FEEDBACK_PHOTOS} photos ready.` : '');
  });
  photo.row.append(preview, description, remove);
  fileList.append(photo.row);
  photos.push(photo);
}

async function addPhotos(files) {
  if (!files.length || processing || sending) return;
  const room = MAX_FEEDBACK_PHOTOS - photos.length;
  if (files.length > room) {
    showStatus(`Choose up to ${room} more ${room === 1 ? 'photo' : 'photos'}.`, true);
    return;
  }
  processing = true;
  updatePhotoFields();
  showStatus('Preparing photos…');
  let failure = '';
  try {
    for (const file of files) {
      try { showPhoto(await prepareFeedbackPhoto(file), file.name); }
      catch (error) { failure ||= error?.message || 'A photo could not be prepared.'; }
    }
  } finally {
    submissionId = null;
    processing = false;
    updatePhotoFields();
    const ready = photos.length ? `${photos.length} of ${MAX_FEEDBACK_PHOTOS} photos ready.` : '';
    showStatus([failure, ready].filter(Boolean).join(' '), !!failure);
  }
}

function validate() {
  if (photos.length && !place.value.trim()) {
    showStatus('Enter the place shown in your photos.', true, place);
    place.focus();
    return false;
  }
  if (photos.length && !permission.checked) {
    showStatus('Confirm that you can share these photos.', true, permission);
    permission.focus();
    return false;
  }
  if (!photos.length && !message.value.trim()) {
    showStatus('Write a message or add reference photos.', true, message);
    message.focus();
    return false;
  }
  return true;
}

function responseError(code) {
  if (code === 413) return 'The photos are too large to send together. Remove one and try again.';
  if (code === 429) return 'Too many recent submissions. Wait a little and try again.';
  return 'Couldn’t send your feedback. Your message and photos are still here.';
}

async function sendFeedback() {
  if (sending || processing || !validate()) return;
  submissionId ??= crypto.randomUUID();
  const body = new FormData(form);
  body.set('id', submissionId);
  body.set('place', place.value.trim());
  body.set('message', message.value.trim());
  body.set('photoConsent', permission.checked ? 'yes' : '');
  photos.forEach(({ blob }, i) => body.append('photos', blob, `photo-${i + 1}.jpg`));

  sending = true;
  fields.disabled = true;
  updatePhotoFields();
  showStatus(photos.length ? 'Sending feedback and photos…' : 'Sending feedback…');
  try {
    const response = await fetch('/golf/feedback', {
      method: 'POST', body, credentials: 'same-origin', mode: 'same-origin',
      signal: AbortSignal.timeout(45_000),
    });
    if (!response.ok) {
      showStatus(responseError(response.status), true);
      return;
    }
    const result = await response.json();
    if (result?.id !== submissionId) throw new Error('Invalid feedback receipt');
    document.getElementById('fb-id').textContent = result.id;
    while (photos.length) removePhoto(photos.at(-1));
    form.hidden = true;
    receipt.hidden = false;
    receiptTitle.focus();
  } catch {
    showStatus(responseError(), true);
  } finally {
    sending = false;
    fields.disabled = false;
    updatePhotoFields();
  }
}

fileInput.accept = FEEDBACK_PHOTO_ACCEPT;
fileInput.addEventListener('change', () => {
  const files = [...fileInput.files];
  fileInput.value = '';
  void addPhotos(files);
});
form.addEventListener('input', event => {
  submissionId = null;
  if (event.target === invalidField) showStatus('');
});
form.addEventListener('submit', event => { event.preventDefault(); void sendFeedback(); });
document.getElementById('fb-another').addEventListener('click', () => {
  form.reset();
  prefill();
  submissionId = null;
  showStatus('');
  receipt.hidden = true;
  form.hidden = false;
  kind.focus();
});
prefill();
updatePhotoFields();
form.hidden = false;
