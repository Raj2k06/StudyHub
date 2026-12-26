const app = document.getElementById('app');
const crumbs = document.getElementById('crumbs');

async function getJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Data nahi mil paya');
  return res.json();
}

// part 2
function makeCard(title, subtitle, onClick) {
  const div = document.createElement('div');
  div.className = 'card';
  const h = document.createElement('h3');
  const p = document.createElement('p');
  h.textContent = title;
  p.textContent = subtitle || '';
  div.append(h, p);
  div.addEventListener('click', onClick);
  return div;
}

function setView(heading, backFn) {
  app.innerHTML = '';
  if (backFn) {
    const b = document.createElement('button');
    b.className = 'back';
    b.textContent = '← Wapas';
    b.addEventListener('click', backFn);
    app.append(b);
  }
  const h = document.createElement('h2');
  h.textContent = heading;
  const grid = document.createElement('div');
  grid.className = 'grid';
  app.append(h, grid);
  return grid;
}

function showError(err) {
  const p = document.createElement('p');
  p.className = 'error';
  p.textContent = err.message;
  app.append(p);
}

async function showInstitutes() {
  crumbs.textContent = '';
  const grid = setView('Select Institute');
  try {
    const data = await getJSON('/institutes');
    data.forEach(i => grid.append(makeCard(i.short_name, i.name, () => showBranches(i))));
  } catch (err) { showError(err); }
}

async function showBranches(inst) {
  crumbs.textContent = inst.short_name;
  const grid = setView('Select Branch', showInstitutes);
  try {
    const data = await getJSON(`/institutes/${inst.id}/branches`);
    data.forEach(b => grid.append(makeCard(b.short_name, b.name, () => showSubjects(inst, b))));
  } catch (err) { showError(err); }
}

async function showSubjects(inst, branch) {
  crumbs.textContent = `${inst.short_name} › ${branch.short_name} › Sem 3`;
  const grid = setView('Subjects (3rd Semester)', () => showBranches(inst));
  try {
    const data = await getJSON(`/branches/${branch.id}/subjects?semester=3`);
    data.forEach(s => grid.append(makeCard(s.code, s.name, () => showSubject(inst, branch, s))));
  } catch (err) { showError(err); }
}

const TYPE_LABELS = {
  syllabus: 'Syllabus',
  notes: 'Notes',
  pyq: 'Previous Year Questions',
  other: 'Other',
};

async function showSubject(inst, branch, subject) {
  crumbs.textContent = `${inst.short_name} › ${branch.short_name} › ${subject.code}`;
  setView(subject.name, () => showSubjects(inst, branch));

  const isAdmin = currentUser && currentUser.role === 'admin';

  // sirf admin ko ye button dikhega
  if (isAdmin) {
    const addBtn = makeButton('+ Add resource', () => showAddResource(inst, branch, subject));
    addBtn.className = 'add-btn';
    app.append(addBtn);
  }

  try {
    const data = await getJSON(`/subjects/${subject.id}/resources`);

    if (data.length === 0) {
      const p = document.createElement('p');
      p.textContent = 'No resources yet.';
      app.append(p);
      return;
    }

    // har type ka alag section
    Object.keys(TYPE_LABELS).forEach(type => {
      const items = data.filter(r => r.type === type);
      if (items.length === 0) return;

      const heading = document.createElement('h3');
      heading.className = 'section-title';
      heading.textContent = TYPE_LABELS[type];

      const list = document.createElement('div');
      list.className = 'list';

      items.forEach(r => {
        const item = document.createElement('div');
        item.className = 'item';

        const a = document.createElement('a');
        a.textContent = r.title;
        // sirf http/https links allow karo
        if (/^https?:\/\//.test(r.file_url)) {
          a.href = r.file_url;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
        }
        item.append(a);

        // tag mein unit aur official dikhao
        const tagText = [
          r.unit ? 'Unit ' + r.unit : null,
          r.source === 'official' ? 'official' : null,
        ].filter(Boolean).join(' · ');

        if (tagText) {
          const tag = document.createElement('span');
          tag.className = 'tag';
          tag.textContent = tagText;
          item.append(tag);
        }

        // admin ko delete button
        if (isAdmin) {
          const del = document.createElement('button');
          del.className = 'del-btn';
          del.textContent = 'Delete';
          del.addEventListener('click', async () => {
            if (!confirm('Delete "' + r.title + '"?')) return;
            try {
              await api('/resources/' + r.id, { method: 'DELETE' });
              showSubject(inst, branch, subject);
            } catch (err) {
              alert(err.message);
            }
          });
          item.append(del);
        }

        list.append(item);
      });

      app.append(heading, list);
    });
  } catch (err) { showError(err); }
}

let currentUser = null;

async function api(url, options = {}) {
  const token = localStorage.getItem('token');
  const headers = { ...(options.headers || {}) };
  if (options.body) headers['Content-Type'] = 'application/json';
  if (token) headers['Authorization'] = 'Bearer ' + token;

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}


async function loadUser() {
  if (!localStorage.getItem('token')) { currentUser = null; return; }
  try {
    currentUser = await api('/me');
  } catch (err) {
    localStorage.removeItem('token');
    currentUser = null;
  }
}

function makeButton(label, onClick) {
  const b = document.createElement('button');
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}

function renderAuthBar() {
  const box = document.getElementById('auth');
  box.innerHTML = '';
  if (currentUser) {
    const name = document.createElement('span');
    name.textContent = currentUser.name;
    box.append(name, makeButton('Logout', logout));
  } else {
       box.append(makeButton('Login', showLogin), makeButton('Sign up', showSignup));
  }
}

function logout() {
  localStorage.removeItem('token');
  currentUser = null;
  renderAuthBar();
  showInstitutes();
}


function makeField(label, type, name) {
  const wrap = document.createElement('label');
  wrap.className = 'field';
  wrap.textContent = label;
  const input = document.createElement('input');
  input.type = type;
  input.name = name;
  input.required = true;
  wrap.append(input);
  return wrap;
}

function showLogin() {
  crumbs.textContent = '';
  app.innerHTML = '';
  const h = document.createElement('h2');
  h.textContent = 'Login';

  const form = document.createElement('form');
  form.className = 'form';
  const btn = document.createElement('button');
  btn.type = 'submit';
  btn.textContent = 'Login';
  const msg = document.createElement('p');
  msg.className = 'error';
  form.append(makeField('Email', 'email', 'email'), makeField('Password', 'password', 'password'), btn, msg);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    msg.textContent = '';
    try {
      const data = await api('/login', {
        method: 'POST',
        body: JSON.stringify({ email: form.email.value, password: form.password.value }),
      });
      localStorage.setItem('token', data.token);
      await loadUser();
      renderAuthBar();
      showInstitutes();
    } catch (err) {
      msg.textContent = err.message;
    }
  });

  app.append(h, form);
}


function showSignup() {              
  crumbs.textContent = '';
  app.innerHTML = '';
  const h = document.createElement('h2');
  h.textContent = 'Create account';

  const form = document.createElement('form');
  form.className = 'form';
  const pwField = makeField('Password (min 6 characters)', 'password', 'password');
  pwField.querySelector('input').minLength = 6;
  const btn = document.createElement('button');
  btn.type = 'submit';
  btn.textContent = 'Sign up';
  const msg = document.createElement('p');
  msg.className = 'error';
  form.append(makeField('Name', 'text', 'name'), makeField('Email', 'email', 'email'), pwField, btn, msg);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    msg.textContent = '';
    try {
      await api('/signup', {
        method: 'POST',
        body: JSON.stringify({ name: form.name.value, email: form.email.value, password: form.password.value }),
      });
      const data = await api('/login', {
        method: 'POST',
        body: JSON.stringify({ email: form.email.value, password: form.password.value }),
      });
      localStorage.setItem('token', data.token);
      await loadUser();
      renderAuthBar();
      showInstitutes();
    } catch (err) {
      msg.textContent = err.message;
    }
  });

  app.append(h, form);
}    

function showAddResource(inst, branch, subject) {
  crumbs.textContent = `${inst.short_name} › ${branch.short_name} › ${subject.code} › Add`;
  app.innerHTML = '';

  const back = document.createElement('button');
  back.className = 'back';
  back.textContent = '← Back';
  back.addEventListener('click', () => showSubject(inst, branch, subject));

  const h = document.createElement('h2');
  h.textContent = 'Add resource to ' + subject.code;

  const form = document.createElement('form');
  form.className = 'form';

  const titleField = makeField('Title', 'text', 'title');
  const titleInput = titleField.querySelector('input');

  // type chunne ka dropdown
  const typeField = document.createElement('label');
  typeField.className = 'field';
  typeField.textContent = 'Type';
  const typeSelect = document.createElement('select');
  ['syllabus', 'notes', 'pyq', 'other'].forEach(t => {
    const opt = document.createElement('option');
    opt.value = t;
    opt.textContent = t;
    typeSelect.append(opt);
  });
  typeField.append(typeSelect);

  // unit optional hai
  const unitField = makeField('Unit (optional, 1-10)', 'number', 'unit');
  const unitInput = unitField.querySelector('input');
  unitInput.required = false;
  unitInput.min = 1;
  unitInput.max = 10;

  const urlField = makeField('Link (https://...)', 'url', 'url');
  const urlInput = urlField.querySelector('input');

  const btn = document.createElement('button');
  btn.type = 'submit';
  btn.textContent = 'Add';
  const msg = document.createElement('p');
  msg.className = 'error';

  form.append(titleField, typeField, unitField, urlField, btn, msg);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    msg.textContent = '';
    try {
      await api('/resources', {
        method: 'POST',
        body: JSON.stringify({
          subject_id: subject.id,
          title: titleInput.value,
          type: typeSelect.value,
          unit: unitInput.value ? Number(unitInput.value) : null,
          file_url: urlInput.value,
        }),
      });
      showSubject(inst, branch, subject);
    } catch (err) {
      msg.textContent = err.message;
    }
  });

  app.append(back, h, form);
}


// search result ki row se subject page kholna
function openSubjectFromRow(r) {
  const inst = { id: r.inst_id, short_name: r.inst_short, name: r.inst_name };
  const branch = { id: r.branch_id, short_name: r.branch_short, name: r.branch_name };
  const subject = { id: r.subject_id, code: r.subject_code, name: r.subject_name };
  showSubject(inst, branch, subject);
}

async function showSearch(q) {
  crumbs.textContent = 'Search';
  const box = setView('Results for "' + q + '"', showInstitutes);
  box.className = 'list';

  try {
    const data = await getJSON('/search?q=' + encodeURIComponent(q));

    if (data.subjects.length === 0 && data.resources.length === 0) {
      const p = document.createElement('p');
      p.textContent = 'No results found.';
      box.append(p);
      return;
    }

    // subjects
    data.subjects.forEach(r => {
      box.append(makeCard(
        r.subject_code,
        r.subject_name + ' (' + r.inst_short + ' › ' + r.branch_short + ')',
        () => openSubjectFromRow(r)
      ));
    });

    // resources
    data.resources.forEach(r => {
      const item = document.createElement('div');
      item.className = 'item';

      const a = document.createElement('a');
      a.textContent = r.title;
      if (/^https?:\/\//.test(r.file_url)) {
        a.href = r.file_url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
      }

      const tag = document.createElement('span');
      tag.className = 'tag';
      tag.textContent = r.subject_code + (r.unit ? ' · Unit ' + r.unit : '');

      const open = makeButton('Open subject', () => openSubjectFromRow(r));
      open.className = 'link-btn';

      item.append(a, tag, open);
      box.append(item);
    });
  } catch (err) { showError(err); }
}

document.getElementById('search-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const q = document.getElementById('search-input').value.trim();
  if (q.length < 2) return;
  showSearch(q);
});


(async () => {
  await loadUser();
  renderAuthBar();
  showInstitutes();
})();