function selectProblem(key, btn) {
  document.querySelectorAll('.problem-card').forEach(c => {
    c.classList.remove('border-2', 'border-light-primary');
    c.classList.add('border', 'border-light-outline-variant');
  });
  btn.classList.remove('border', 'border-light-outline-variant');
  btn.classList.add('border-2', 'border-light-primary');
  document.querySelectorAll('[role="radiogroup"] button').forEach(b => b.setAttribute('aria-checked', String(b === btn)));
  const data = window.CANAIS[key];
  document.getElementById('guia-selected-tag').textContent = data.tag;
  document.getElementById('guia-canal-title').textContent = data.title;
  document.getElementById('guia-canal-desc').textContent = data.desc;
  document.getElementById('guia-alt-desc').textContent = data.alt;
  document.getElementById('guia-registrar').href = '/registrar?categoria=' + encodeURIComponent(key);
}
