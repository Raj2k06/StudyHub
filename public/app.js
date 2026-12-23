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

function showSubject(inst, branch, subject) {
  crumbs.textContent = `${inst.short_name} › ${branch.short_name} › ${subject.code}`;
  setView(subject.name, () => showSubjects(inst, branch));
  const p = document.createElement('p');
  p.textContent = 'Syllabus, notes aur PYQ coming soon...';
  app.append(p);
}

showInstitutes();