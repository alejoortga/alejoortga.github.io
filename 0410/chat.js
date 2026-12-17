const endpoint = 'https://jsgdxocffuehucxfdbfn.supabase.co';
const publicKey = 'sb_publishable_bJ7mmtjzqOMbOBNDhUe4Tg_qvrQAzVB';
const get = id => document.getElementById(id);
const status = get('status');
const list = get('messages');
const thread = list.parentElement;
const attachment = get('attachment');
const photoInput = get('send').elements.photo;
const time = new Intl.DateTimeFormat('es-CO', { hour: 'numeric', minute: '2-digit' });
const date = new Intl.DateTimeFormat('es-CO', { dateStyle: 'long' });
photoInput.addEventListener('change', () => {
  attachment.textContent = photoInput.files[0]?.name || '';
  attachment.hidden = !attachment.textContent;
});
let session;
let profile;
let polling;
let refreshing;
let history = new Map();
let oldestLoaded;
let initialSecret;

async function request(path, method = 'GET', payload, token = session?.access_token) {
  const headers = { apikey: publicKey };
  if (token) headers.Authorization = 'Bearer ' + token;
  if (payload !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(endpoint + path, {
    method, headers, cache: 'no-store',
    body: payload === undefined ? undefined : JSON.stringify(payload)
  });
  if (!response.ok) throw new Error('HTTP ' + response.status);
  const result = await response.text();
  return result ? JSON.parse(result) : null;
}

async function rest(path, method, data) {
  if (session.expires_at <= Date.now() / 1000 + 30) {
    refreshing ||= request('/auth/v1/token?grant_type=refresh_token', 'POST',
      { refresh_token: session.refresh_token }).then(result => { session = result; })
      .finally(() => { refreshing = null; });
    await refreshing;
  }
  return request('/rest/v1/' + path, method, data);
}

function submit(form, handler, errorText) {
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    if (button.disabled) return;
    button.disabled = true;
    status.textContent = '';
    try { await handler(new FormData(form)); }
    catch { status.textContent = errorText; }
    finally { button.disabled = false; }
  });
}

async function openChat() {
  get('access').hidden = true;
  get('chat').hidden = false;
  document.body.classList.add('in-conversation');
  get('emoji').value = profile.emoji;
  await load();
  polling = setInterval(() => load().catch(() => {
    status.textContent = 'No se pudo actualizar. Volveremos a intentar.';
  }), 5000);
}

submit(get('login'), async data => {
  session = await request('/auth/v1/token?grant_type=password', 'POST', {
    email: data.get('slot') + '@0410.alejoortga.com', password: data.get('secret')
  }, null);
  [profile] = await rest('chat_members?id=eq.' + session.user.id);
  if (!profile) throw new Error('Cuenta sin acceso');
  get('login').reset();
  if (profile.name) await openChat();
  else {
    initialSecret = data.get('secret');
    get('login').hidden = true;
    get('activate').hidden = false;
    get('activate').elements.displayName.focus();
  }
}, 'No pudimos abrir el acceso. Verifica tu usuario y contraseña o invitación.');

submit(get('activate'), async data => {
  const displayName = data.get('displayName').trim();
  const password = data.get('password');
  if (password === initialSecret) {
    status.textContent = 'Elige una contraseña distinta de la invitación.';
    return;
  }
  if (!displayName || new TextEncoder().encode(password).length > 72) throw new Error();
  await request('/auth/v1/user', 'PUT', { password });
  await rest('rpc/chat_activate', 'POST', { display_name: displayName });
  [profile] = await rest('chat_members?id=eq.' + session.user.id);
  if (!profile?.name) throw new Error();
  initialSecret = null;
  get('activate').reset();
  await openChat();
}, 'No se pudo completar el acceso. Usa un nombre válido y una contraseña de al menos 12 caracteres.');

async function load(older = false) {
  const [members, rows] = await Promise.all([
    rest('chat_members?select=id,name,emoji'),
    rest('chat_messages?order=id.desc&limit=12' + (older ? '&id=lt.' + oldestLoaded : ''))
  ]);
  if (older || oldestLoaded === undefined) {
    if (rows.length) oldestLoaded = rows.at(-1).id;
    get('older').hidden = rows.length < 12;
  }
  rows.forEach(row => history.set(row.id, row));
  const peer = members.find(member => member.id !== profile.id && member.name);
  get('peer-name').textContent = peer?.name || 'Conversación';
  get('peer-emoji').textContent = peer?.emoji || '💬';
  const bottom = thread.scrollHeight - thread.scrollTop - thread.clientHeight < 100;
  const oldHeight = thread.scrollHeight;
  const fragment = document.createDocumentFragment();
  let previousDay;
  for (const row of [...history.values()].sort((a, b) => a.id - b.id)) {
    const member = members.find(person => person.id === row.sender);
    const timestamp = new Date(row.created_at);
    const day = date.format(timestamp);
    if (day !== previousDay) {
      const divider = document.createElement('li');
      divider.className = 'day';
      divider.textContent = day;
      fragment.append(divider);
      previousDay = day;
    }
    const item = document.createElement('li');
    item.className = 'message';
    item.setAttribute('aria-label', row.sender === profile.id ? 'Tu mensaje' : (member?.name || 'Mensaje recibido'));
    item.classList.toggle('mine', row.sender === profile.id);
    if (row.sender !== profile.id) {
      const avatar = document.createElement('span');
      avatar.className = 'message-avatar';
      avatar.setAttribute('aria-hidden', 'true');
      avatar.textContent = member?.emoji || '💬';
      item.append(avatar);
    }
    const meta = document.createElement('time');
    meta.dateTime = row.created_at;
    meta.textContent = time.format(timestamp);
    if (row.body) {
      const paragraph = document.createElement('p');
      paragraph.textContent = row.body;
      item.append(paragraph);
    }
    if (row.photo?.startsWith('data:image/jpeg;base64,')) {
      const image = document.createElement('img');
      image.src = row.photo;
      image.alt = 'Imagen adjunta';
      item.append(image);
    }
    item.append(meta);
    fragment.append(item);
  }
  list.replaceChildren(fragment);
  if (older) thread.scrollTop += thread.scrollHeight - oldHeight;
  else if (bottom) thread.scrollTop = thread.scrollHeight;
}

async function imageData(file) {
  if (!file.size) return null;
  if (file.size > 15_000_000 || !['image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error();
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 960 / Math.max(bitmap.width, bitmap.height));
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const data = canvas.toDataURL('image/jpeg', .72);
  if (data.length > 350000) throw new Error();
  return data;
}

submit(get('send'), async data => {
  const body = data.get('body').trim();
  const photo = await imageData(data.get('photo'));
  if (!body && !photo) return;
  await rest('chat_messages', 'POST', { body, photo });
  get('send').reset();
  attachment.hidden = true;
  await load();
  thread.scrollTop = thread.scrollHeight;
}, 'No se pudo enviar o actualizar. Verifica el chat antes de reenviar. Se admiten imágenes JPG, PNG y WebP.');

get('older').onclick = () => load(true).catch(() => {
  status.textContent = 'No se pudieron cargar los mensajes anteriores.';
});
get('emoji').onchange = async event => {
  try {
    await rest('chat_members?id=eq.' + profile.id, 'PATCH', { emoji: event.target.value });
    profile.emoji = event.target.value;
    await load();
  } catch { status.textContent = 'No se pudo actualizar el emoji.'; }
};
get('exit').onclick = () => {
  clearInterval(polling);
  request('/auth/v1/logout?scope=local', 'POST').catch(() => {});
  location.reload();
};
addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
