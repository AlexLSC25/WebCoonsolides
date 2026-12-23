const $ = s => document.querySelector(s);
const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const leerDato = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };

// Letra grande y alto contraste
let tam = Number(leerDato('tam')) || 100;
const aplicarTam = () => { document.documentElement.style.fontSize = tam + '%'; guardar('tam', tam); };
aplicarTam();
$('#mas').onclick = () => { tam = Math.min(160, tam + 10); aplicarTam(); };
$('#menos').onclick = () => { tam = Math.max(90, tam - 10); aplicarTam(); };
const contraste = on => {
  document.body.classList.toggle('contraste', on);
  $('#contraste').setAttribute('aria-pressed', on);
  guardar('contraste', on ? '1' : '');
};
contraste(leerDato('contraste') === '1');
$('#contraste').onclick = () => contraste(!document.body.classList.contains('contraste'));

// Lectura en voz alta (usa las voces instaladas en el equipo)
function hablar(texto) {
  if (!('speechSynthesis' in window)) return alert('Este navegador no permite la lectura en voz alta.');
  speechSynthesis.cancel();
  (texto.match(/[^.!?\n]+[.!?]*/g) || []).forEach(frase => {
    const u = new SpeechSynthesisUtterance(frase);
    u.lang = 'es-CO';
    speechSynthesis.speak(u);
  });
}
$('#leer').onclick = () => hablar($('#contenido').innerText);
$('#callar').onclick = () => window.speechSynthesis && speechSynthesis.cancel();
document.querySelectorAll('.oir').forEach(b =>
  b.onclick = () => { const d = b.closest('details'); hablar(d.querySelector('summary').innerText + '. ' + d.querySelector('p').innerText); });

document.querySelectorAll('form[data-confirmar]').forEach(f =>
  f.onsubmit = () => confirm(f.dataset.confirmar));

// Buscador de preguntas frecuentes
const sinTildes = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const filtro = $('#filtro');
if (filtro) filtro.oninput = () => document.querySelectorAll('details').forEach(d =>
  d.hidden = !sinTildes(d.textContent).includes(sinTildes(filtro.value)));

// Consulta al asistente
const form = $('#consulta');
if (form) form.onsubmit = async e => {
  e.preventDefault();
  const caja = $('#respuesta'), boton = form.querySelector('button');
  const nodo = (tipo, texto) => { const n = document.createElement(tipo); n.textContent = texto; return n; };
  caja.hidden = false;
  caja.replaceChildren(nodo('p', 'Revisando los documentos…'));
  boton.disabled = true;
  try {
    const r = await fetch('/api/preguntar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF': form.dataset.csrf },
      body: JSON.stringify({ area: form.dataset.area, pregunta: $('#pregunta').value })
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error);
    caja.replaceChildren(nodo('div', d.respuesta));
    d.fuentes.forEach(f => {
      const q = nodo('blockquote', '');
      q.append(nodo('strong', `[${f.n}] ${f.titulo} · pág. ${f.pagina} · ${f.anio}${f.fuente ? ' · ' + f.fuente : ''}`), nodo('div', f.texto));
      caja.append(q);
    });
    (d.enlaces || []).forEach(f => {
      const a = nodo('a', 'Fuente: ' + f.nombre);
      a.href = f.url; a.target = '_blank'; a.rel = 'noopener'; a.style.display = 'block';
      caja.append(a);
    });
    const b = nodo('button', '🔊 Escuchar respuesta');
    b.type = 'button';
    b.onclick = () => hablar(d.respuesta.replace(/\[\d+\]/g, ''));
    caja.append(b);
    const pro = nodo('button', '💬 Consultar un profesional');
    pro.type = 'button';
    pro.className = 'profesional';
    const pregunta = $('#pregunta').value;
    pro.onclick = () => {
      if (!form.dataset.wa) return alert('Aún no se ha configurado el WhatsApp del profesional.');
      const mensaje = `Hola, tengo una consulta del ${form.dataset.nombre} de Coonsolides: ${pregunta}`;
      window.open(`https://wa.me/${form.dataset.wa}?text=${encodeURIComponent(mensaje)}`, '_blank', 'noopener');
    };
    caja.append(' ', pro);
  } catch (err) {
    caja.replaceChildren(nodo('p', err.message || 'No se pudo consultar. Recargue la página.'));
  } finally {
    boton.disabled = false;
  }
};

// Mantiene la cuenta ocupada mientras esta página esté a la vista
if (document.querySelector('script[data-sesion="1"]')) {
  setInterval(() => {
    if (document.visibilityState === 'visible')
      fetch('/api/activo').then(r => { if (r.status === 401) location.href = '/entrar'; }).catch(() => {});
  }, 60000);
}
