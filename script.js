const clasesFuentes = [
  'fuente-sans',
  'fuente-serif',
  'fuente-mono',
  'fuente-redondeada',
  'fuente-elegante'
];

const clasesFondos = [
  'fondo-suave',
  'fondo-noche',
  'fondo-atardecer',
  'fondo-bosque',
  'fondo-cuadricula',
  'fondo-bluelock',
  'fondo-hellokitty',
  'fondo-jujutsu',
  'fondo-boticaria',
  'fondo-mitsuriobani',
  'fondo-pompompurin',
  'fondo-spyxfamily'
];

// Fondos donde la tarjeta activa modo oscuro automáticamente
const fondosOscuros = new Set([
  'noche',
  'bluelock',
  'jujutsu',
  'boticaria',
  'mitsuriobani'
]);

const CLAVE_BORRADOR = 'borradorCalculadoraNotasV1';
const CLAVE_HISTORIAL = 'historialCalculadoraNotasV1';
let historialCalculos = [];
let ultimoResumenPlano = '';

// --- Rastro de bolitas arcoíris al mover el cursor ---
const coloresArcoiris = [
  '#ff3b30',
  '#ff9500',
  '#ffcc00',
  '#34c759',
  '#00c7be',
  '#007aff',
  '#af52de',
  '#ff2d55'
];
let indiceArcoiris = 0;
let ultimoTiempoBolita = 0;

function crearBolitaArcoiris(x, y) {
  const bolita = document.createElement('span');
  bolita.className = 'bolita-arcoiris';

  const color = coloresArcoiris[indiceArcoiris % coloresArcoiris.length];
  indiceArcoiris += 1;

  const desplazamientoX = (Math.random() - 0.5) * 14;
  const caidaY = 18 + Math.random() * 22;

  bolita.style.backgroundColor = color;
  bolita.style.left = `${x + desplazamientoX}px`;
  bolita.style.top = `${y}px`;

  document.body.appendChild(bolita);

  requestAnimationFrame(() => {
    bolita.style.top = `${y + caidaY}px`;
    bolita.style.transform = 'translate(-50%, -50%) scale(0.15)';
    bolita.style.opacity = '0';
  });

  setTimeout(() => {
    bolita.remove();
  }, 680);
}

function configurarRastroArcoiris() {
  document.addEventListener('mousemove', (evento) => {
    const ahora = performance.now();
    if (ahora - ultimoTiempoBolita < 28) return;
    ultimoTiempoBolita = ahora;
    crearBolitaArcoiris(evento.clientX, evento.clientY);
  });
}

// --- Sistema de sonidos suaves con Web Audio API ---
let sonidoActivo = true;
let audioCtx = null;

function obtenerAudioContext() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!audioCtx) {
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function reproducirTono({ frecuencia = 520, frecuenciaFinal = null, duracion = 0.06, volumen = 0.05, tipo = 'sine' }) {
  if (!sonidoActivo) return;
  const ctx = obtenerAudioContext();
  if (!ctx) return;

  const ahora = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = tipo;
  osc.frequency.setValueAtTime(frecuencia, ahora);
  if (frecuenciaFinal !== null) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(frecuenciaFinal, 40), ahora + duracion);
  }

  gain.gain.setValueAtTime(0.0001, ahora);
  gain.gain.linearRampToValueAtTime(volumen, ahora + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, ahora + duracion);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(ahora);
  osc.stop(ahora + duracion + 0.01);
}

function sonidoHover() {
  reproducirTono({ frecuencia: 620, frecuenciaFinal: 680, duracion: 0.035, volumen: 0.025, tipo: 'sine' });
}

function sonidoElegir() {
  reproducirTono({ frecuencia: 480, frecuenciaFinal: 740, duracion: 0.08, volumen: 0.055, tipo: 'triangle' });
}

function sonidoTeclaNumero(caracter) {
  let freq = 560;
  if (caracter === '.') {
    freq = 640;
  } else if (caracter === ',') {
    freq = 690;
  } else if (!Number.isNaN(Number(caracter))) {
    freq = 440 + Number(caracter) * 35;
  }
  reproducirTono({ frecuencia: freq, frecuenciaFinal: freq * 0.92, duracion: 0.045, volumen: 0.04, tipo: 'sine' });
}

function actualizarBotonSonido() {
  const btn = document.getElementById('btnSonido');
  if (!btn) return;
  btn.textContent = sonidoActivo ? '🔊 Sonido' : '🔇 Silencio';
}

function toggleSonido() {
  sonidoActivo = !sonidoActivo;
  localStorage.setItem('sonidoActivo', String(sonidoActivo));
  actualizarBotonSonido();
  if (sonidoActivo) {
    sonidoElegir();
  }
}

function configurarEventosInteractivos() {
  document.addEventListener('mouseover', (evento) => {
    const objetivo = evento.target.closest('button, summary, .lista-opciones li button');
    if (!objetivo) return;
    if (objetivo.contains(evento.relatedTarget)) return;
    sonidoHover();
  });

  document.addEventListener('keydown', (evento) => {
    const input = evento.target.closest('input[type="text"]');
    if (!input) return;
    if (evento.ctrlKey || evento.metaKey || evento.altKey) return;

    const esNumeroOSeparador = /^[0-9.,]$/.test(evento.key);
    const esBorrar = evento.key === 'Backspace' || evento.key === 'Delete';
    if (esNumeroOSeparador || esBorrar) {
      sonidoTeclaNumero(esBorrar ? '0' : evento.key);
    }
  });
}

// --- Historial de cálculos (con carga al hacer clic) ---
function guardarHistorial() {
  localStorage.setItem(CLAVE_HISTORIAL, JSON.stringify(historialCalculos));
}

function renderizarHistorial() {
  const lista = document.getElementById('listaHistorial');
  const vacio = document.getElementById('historialVacio');
  const btnLimpiarTodo = document.getElementById('btnLimpiarHistorial');
  if (!lista || !vacio || !btnLimpiarTodo) return;

  lista.innerHTML = '';

  if (historialCalculos.length === 0) {
    vacio.classList.remove('oculto');
    btnLimpiarTodo.classList.add('oculto');
    return;
  }

  vacio.classList.add('oculto');
  btnLimpiarTodo.classList.remove('oculto');

  historialCalculos.forEach((item) => {
    const li = document.createElement('li');
    li.className = 'historial-item';
    li.title = 'Haz clic para cargar y editar este cálculo';

    li.addEventListener('click', (evento) => {
      if (evento.target.closest('.btn-borrar-item')) return;
      cargarCalculoDesdeHistorial(item.id);
    });

    li.innerHTML = `
      <div class="historial-texto">
        <span class="historial-titulo">${item.materia}</span>
        <span class="historial-detalle">${item.resumen}</span>
      </div>
      <button type="button" class="btn-borrar-item" title="Borrar este registro" onclick="borrarRegistroHistorial('${item.id}')">✕</button>
    `;
    lista.appendChild(li);
  });
}

function obtenerEstadoActualParaHistorial() {
  const cortes = Array.from(document.querySelectorAll('#listaCortes .corte-item')).map((fila) => ({
    nota: fila.querySelector('.input-nota').value,
    porc: fila.querySelector('.input-porc').value
  }));

  return {
    materia: document.getElementById('nombreMateria').value.trim(),
    escalaMax: document.getElementById('escalaMax').value,
    notaMinima: document.getElementById('notaMinima').value,
    notaObjetivo: document.getElementById('notaObjetivo').value,
    cortes
  };
}

function agregarAlHistorial(materia, resumen, snapshot) {
  const nuevoRegistro = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    materia: materia || 'Materia sin nombre',
    resumen,
    snapshot
  };
  historialCalculos.unshift(nuevoRegistro);
  if (historialCalculos.length > 20) {
    historialCalculos = historialCalculos.slice(0, 20);
  }
  guardarHistorial();
  renderizarHistorial();
}

function cargarCalculoDesdeHistorial(id) {
  const registro = historialCalculos.find((item) => item.id === id);
  if (!registro || !registro.snapshot) return;

  const snap = registro.snapshot;
  document.getElementById('nombreMateria').value = snap.materia || '';
  if (snap.escalaMax) document.getElementById('escalaMax').value = snap.escalaMax;
  if (snap.notaMinima) document.getElementById('notaMinima').value = snap.notaMinima;
  document.getElementById('notaObjetivo').value = snap.notaObjetivo || '';

  if (Array.isArray(snap.cortes) && snap.cortes.length > 0) {
    const lista = document.getElementById('listaCortes');
    lista.innerHTML = '';
    snap.cortes.forEach((c) => {
      agregarCorte(c.porc ?? '', c.nota ?? '', false);
    });
  }

  guardarBorrador();
  sonidoElegir();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function borrarRegistroHistorial(id) {
  historialCalculos = historialCalculos.filter((item) => item.id !== id);
  guardarHistorial();
  renderizarHistorial();
  sonidoElegir();
}

function limpiarTodoHistorial() {
  historialCalculos = [];
  guardarHistorial();
  renderizarHistorial();
  sonidoElegir();
}

function cargarHistorial() {
  const raw = localStorage.getItem(CLAVE_HISTORIAL);
  if (!raw) {
    historialCalculos = [];
    renderizarHistorial();
    return;
  }
  try {
    const parsed = JSON.parse(raw);
    historialCalculos = Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    historialCalculos = [];
  }
  renderizarHistorial();
}

// --- Guardado automático de borrador de materia ---
function guardarBorrador() {
  const cortes = Array.from(document.querySelectorAll('#listaCortes .corte-item')).map((fila) => ({
    nota: fila.querySelector('.input-nota').value,
    porc: fila.querySelector('.input-porc').value
  }));

  const borrador = {
    materia: document.getElementById('nombreMateria').value,
    escalaMax: document.getElementById('escalaMax').value,
    notaMinima: document.getElementById('notaMinima').value,
    notaObjetivo: document.getElementById('notaObjetivo').value,
    cortes
  };

  localStorage.setItem(CLAVE_BORRADOR, JSON.stringify(borrador));
}

function cargarBorrador() {
  const raw = localStorage.getItem(CLAVE_BORRADOR);
  if (!raw) return false;

  try {
    const data = JSON.parse(raw);
    if (typeof data.materia === 'string') {
      document.getElementById('nombreMateria').value = data.materia;
    }
    if (typeof data.escalaMax === 'string' && data.escalaMax.trim() !== '') {
      document.getElementById('escalaMax').value = data.escalaMax;
    }
    if (typeof data.notaMinima === 'string' && data.notaMinima.trim() !== '') {
      document.getElementById('notaMinima').value = data.notaMinima;
    }
    if (typeof data.notaObjetivo === 'string') {
      document.getElementById('notaObjetivo').value = data.notaObjetivo;
    }

    if (Array.isArray(data.cortes) && data.cortes.length > 0) {
      const lista = document.getElementById('listaCortes');
      lista.innerHTML = '';
      data.cortes.forEach((c) => {
        agregarCorte(c.porc ?? '', c.nota ?? '', false);
      });
      return true;
    }
  } catch (_) {
    // Si hay datos corruptos en el borrador, se ignoran
  }
  return false;
}

function configurarGuardadoAutomatico() {
  document.addEventListener('input', (evento) => {
    if (evento.target.matches('input[type="text"]')) {
      guardarBorrador();
    }
  });
}

// Convierte texto con coma o punto (ej: "3,5" o "3.5") a número
function leerNumeroDecimal(valorTexto) {
  if (typeof valorTexto !== 'string') return NaN;
  const limpio = valorTexto.trim().replace(',', '.');
  if (limpio === '') return NaN;
  return parseFloat(limpio);
}

function toggleMenu(idMenu) {
  const menuActual = document.getElementById(idMenu);
  const todosLosMenus = document.querySelectorAll('.lista-opciones');

  todosLosMenus.forEach((menu) => {
    if (menu.id !== idMenu) {
      menu.classList.add('oculto');
    }
  });

  menuActual.classList.toggle('oculto');
  sonidoElegir();
}

function actualizarModoOscuroTarjeta(nombreFondo) {
  if (fondosOscuros.has(nombreFondo)) {
    document.body.classList.add('tarjeta-oscura');
  } else {
    document.body.classList.remove('tarjeta-oscura');
  }
}

function cambiarFuente(nombre) {
  document.body.classList.remove(...clasesFuentes);
  document.body.classList.add(`fuente-${nombre}`);
  localStorage.setItem('fuenteSeleccionada', nombre);
  document.getElementById('menuFuentes').classList.add('oculto');
  sonidoElegir();
}

function cambiarFondo(nombre) {
  document.body.classList.remove(...clasesFondos);
  document.body.classList.add(`fondo-${nombre}`);
  actualizarModoOscuroTarjeta(nombre);
  localStorage.setItem('fondoSeleccionado', nombre);
  document.getElementById('menuFondos').classList.add('oculto');
  sonidoElegir();
}

document.addEventListener('click', (evento) => {
  if (!evento.target.closest('.dropdown')) {
    document.querySelectorAll('.lista-opciones').forEach((menu) => {
      menu.classList.add('oculto');
    });
  }
});

// Gestión dinámica de cortes
function reenumerarCortes() {
  const cortes = document.querySelectorAll('.corte-item');
  cortes.forEach((corte, indice) => {
    const numero = indice + 1;
    const titulo = corte.querySelector('.corte-titulo');
    const botonQuitar = corte.querySelector('.btn-quitar');

    titulo.textContent = `Corte ${numero} (Nota y %):`;
    if (botonQuitar) {
      botonQuitar.style.display = cortes.length > 1 ? 'inline-block' : 'none';
    }
  });
}

function agregarCorte(porcentajeInicial = '', notaInicial = '', emitirSonido = true) {
  const lista = document.getElementById('listaCortes');
  const div = document.createElement('div');
  div.className = 'corte-item';

  div.innerHTML = `
    <div class="corte-header">
      <span class="corte-titulo">Corte:</span>
      <button type="button" class="btn-quitar" title="Eliminar corte" onclick="eliminarCorte(this)">✕</button>
    </div>
    <div class="row">
      <input type="text" class="input-nota" inputmode="decimal" value="${notaInicial}" placeholder="Ej: 3,5 (vacío si falta)">
      <input type="text" class="input-porc" inputmode="decimal" value="${porcentajeInicial}" placeholder="%">
      <span>%</span>
    </div>
  `;

  lista.appendChild(div);
  reenumerarCortes();
  guardarBorrador();
  if (emitirSonido) {
    sonidoElegir();
  }
}

function eliminarCorte(boton) {
  const cortes = document.querySelectorAll('.corte-item');
  if (cortes.length <= 1) return;
  boton.closest('.corte-item').remove();
  reenumerarCortes();
  guardarBorrador();
  sonidoElegir();
}

function inicializarCortesPorDefecto() {
  const lista = document.getElementById('listaCortes');
  lista.innerHTML = '';
  agregarCorte(30, '', false);
  agregarCorte(30, '', false);
  agregarCorte(40, '', false);
  guardarBorrador();
}

// --- Simulación rápida de % del último corte ---
function limpiarSimulacion() {
  document.getElementById('simPorcUltimo').value = '';
  const box = document.getElementById('resultadoSimulacion');
  box.textContent = '';
  box.classList.add('oculto');
  sonidoElegir();
}

function simularUltimoCorte() {
  sonidoElegir();
  const box = document.getElementById('resultadoSimulacion');
  box.classList.remove('oculto');

  const escalaMax = leerNumeroDecimal(document.getElementById('escalaMax').value);
  const minima = leerNumeroDecimal(document.getElementById('notaMinima').value);
  const nuevoPorcUltimo = leerNumeroDecimal(document.getElementById('simPorcUltimo').value);

  if (isNaN(escalaMax) || escalaMax <= 0 || isNaN(minima)) {
    box.textContent = '⚠️ Verifica primero la escala máxima y la nota mínima.';
    return;
  }

  if (isNaN(nuevoPorcUltimo) || nuevoPorcUltimo <= 0 || nuevoPorcUltimo >= 100) {
    box.textContent = '⚠️ Ingresa un nuevo porcentaje para el último corte entre 1% y 99%.';
    return;
  }

  const filas = Array.from(document.querySelectorAll('#listaCortes .corte-item'));
  if (filas.length < 2) {
    box.textContent = '⚠️ Necesitas al menos 2 cortes para simular un cambio en el último corte.';
    return;
  }

  const cortesBase = filas.map((fila, idx) => ({
    numero: idx + 1,
    rawNota: fila.querySelector('.input-nota').value.trim(),
    nota: leerNumeroDecimal(fila.querySelector('.input-nota').value),
    porc: leerNumeroDecimal(fila.querySelector('.input-porc').value) || 0
  }));

  const sumaBase = cortesBase.reduce((acc, c) => acc + c.porc, 0);
  if (sumaBase <= 0) {
    box.textContent = '⚠️ Los porcentajes actuales deben sumar más de 0%.';
    return;
  }

  const restoPorc = 100 - nuevoPorcUltimo;
  const cortesSimulados = cortesBase.map((c, idx) => {
    if (idx === cortesBase.length - 1) {
      return { ...c, porcSim: nuevoPorcUltimo };
    }
    const pesoRelativo = c.porc / sumaBase;
    return { ...c, porcSim: pesoRelativo * restoPorc };
  });

  const ultimoSim = cortesSimulados[cortesSimulados.length - 1];
  const previosSim = cortesSimulados.slice(0, -1);

  for (const c of previosSim) {
    if (c.rawNota !== '' && (isNaN(c.nota) || c.nota < 0 || c.nota > escalaMax)) {
      box.textContent = `⚠️ Revisa la nota del Corte ${c.numero} (debe estar entre 0 y ${escalaMax}).`;
      return;
    }
  }

  const acumuladoSim = previosSim
    .filter((c) => c.rawNota !== '')
    .reduce((acc, c) => acc + c.nota * (c.porcSim / 100), 0);

  const notaNecesariaSim = (minima - acumuladoSim) / (ultimoSim.porcSim / 100);
  const notaIdealSim = acumuladoSim + escalaMax * (ultimoSim.porcSim / 100);

  const necTexto =
    notaNecesariaSim <= 0
      ? '0,00 (ya cubriste la mínima)'
      : notaNecesariaSim > escalaMax
        ? `${notaNecesariaSim.toFixed(2)} (supera ${escalaMax})`
        : `${notaNecesariaSim.toFixed(2)}`;

  box.innerHTML = `
    <strong>Simulación con último corte al ${ultimoSim.porcSim.toFixed(1)}%:</strong><br>
    • Acumulado simulado: <strong>${acumuladoSim.toFixed(2)}</strong><br>
    • Necesitarías en el último corte para aprobar (${minima}): <strong>${necTexto}</strong><br>
    • Máxima definitiva posible (sacando ${escalaMax}): <strong>${notaIdealSim.toFixed(2)}</strong> / ${escalaMax}
  `;
}

// --- Barra de progreso, meta opcional y escenarios ---
function ocultarPanelProgreso() {
  const panel = document.getElementById('panelProgreso');
  const escenarios = document.getElementById('escenariosBox');
  panel.classList.add('oculto');
  escenarios.classList.add('oculto');
  escenarios.innerHTML = '';
}

function mostrarProgresoYEscenarios({ acumulado, minima, objetivo, escalaMax, faltantes, notaMinimaNecesariaUltimo }) {
  const panel = document.getElementById('panelProgreso');
  const etiqueta = document.getElementById('etiquetaProgreso');
  const porcentajeTxt = document.getElementById('porcentajeProgreso');
  const barra = document.getElementById('barraRelleno');
  const escenarios = document.getElementById('escenariosBox');

  const metaReferencia = !isNaN(objetivo) && objetivo > 0 ? objetivo : minima;
  const ratioMeta = metaReferencia > 0 ? Math.max(0, Math.min(100, (acumulado / metaReferencia) * 100)) : 100;

  etiqueta.textContent = !isNaN(objetivo) && objetivo > 0
    ? `Avance hacia tu meta (${objetivo})`
    : `Avance hacia la mínima (${minima})`;
  porcentajeTxt.textContent = `${ratioMeta.toFixed(0)}%`;
  barra.style.width = `${ratioMeta}%`;

  if (acumulado >= metaReferencia) {
    barra.style.backgroundColor = '#16a34a';
  } else if (ratioMeta >= 65) {
    barra.style.backgroundColor = '#eab308';
  } else {
    barra.style.backgroundColor = '#2563eb';
  }

  panel.classList.remove('oculto');

  if (faltantes.length === 1) {
    const cortePend = faltantes[0];
    if (cortePend.porc > 0) {
      const notaIdeal = acumulado + escalaMax * (cortePend.porc / 100);
      const minTexto =
        notaMinimaNecesariaUltimo <= 0
          ? `Ya aprobaste (0,00 en el Corte ${cortePend.numero})`
          : notaMinimaNecesariaUltimo > escalaMax
            ? `No alcanza con la escala máxima (${escalaMax})`
            : `${notaMinimaNecesariaUltimo.toFixed(2)} en el Corte ${cortePend.numero}`;

      let lineaObjetivo = '';
      if (!isNaN(objetivo) && objetivo >= 0 && objetivo <= escalaMax) {
        const necObj = (objetivo - acumulado) / (cortePend.porc / 100);
        const objTexto =
          necObj <= 0
            ? `Ya alcanzada (${objetivo})`
            : necObj > escalaMax
              ? `${necObj.toFixed(2)} (supera ${escalaMax})`
              : `${necObj.toFixed(2)} en el Corte ${cortePend.numero}`;
        lineaObjetivo = `<br>• <strong>Para meta ${objetivo}:</strong> ${objTexto}`;
      }

      escenarios.innerHTML = `
        <strong>Escenarios en el Corte ${cortePend.numero} (${cortePend.porc}%):</strong><br>
        • <strong>Escenario mínimo para aprobar (${minima}):</strong> ${minTexto}${lineaObjetivo}<br>
        • <strong>Escenario ideal (sacando ${escalaMax} en el Corte ${cortePend.numero}):</strong> definitiva de <strong>${notaIdeal.toFixed(2)}</strong> / ${escalaMax}
      `;
      escenarios.classList.remove('oculto');
      return;
    }
  }

  escenarios.classList.add('oculto');
  escenarios.innerHTML = '';
}

// --- Copiar resultado ---
function copiarResultado() {
  if (!ultimoResumenPlano) return;
  sonidoElegir();

  const btn = document.getElementById('btnCopiarResultado');
  const confirmarCopia = () => {
    if (!btn) return;
    const textoOriginal = btn.textContent;
    btn.textContent = '✅ ¡Copiado!';
    setTimeout(() => {
      btn.textContent = textoOriginal;
    }, 1600);
  };

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(ultimoResumenPlano).then(confirmarCopia).catch(() => {
      copiarConFallback(ultimoResumenPlano);
      confirmarCopia();
    });
  } else {
    copiarConFallback(ultimoResumenPlano);
    confirmarCopia();
  }
}

function copiarConFallback(texto) {
  const area = document.createElement('textarea');
  area.value = texto;
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  try {
    document.execCommand('copy');
  } catch (_) {}
  area.remove();
}

function limpiarCalculadora() {
  document.querySelectorAll('#listaCortes .input-nota').forEach((input) => {
    input.value = '';
  });
  const cajaResultado = document.getElementById('resultado');
  cajaResultado.innerHTML = '';
  cajaResultado.className = 'resultado oculto';
  ultimoResumenPlano = '';
  document.getElementById('btnCopiarResultado').classList.add('oculto');
  ocultarPanelProgreso();
  guardarBorrador();
  sonidoElegir();
}

function calcularNota() {
  sonidoElegir();
  ocultarPanelProgreso();

  const btnCopiar = document.getElementById('btnCopiarResultado');
  btnCopiar.classList.add('oculto');
  ultimoResumenPlano = '';

  const materiaRaw = document.getElementById('nombreMateria').value.trim();
  const tituloMateria = materiaRaw || 'Calculadora de Notas';
  const prefijoMateria = materiaRaw ? `<strong>${materiaRaw}:</strong><br>` : '';

  const escalaMax = leerNumeroDecimal(document.getElementById('escalaMax').value);
  const minima = leerNumeroDecimal(document.getElementById('notaMinima').value);
  const objetivoRaw = document.getElementById('notaObjetivo').value.trim();
  const objetivo = objetivoRaw === '' ? NaN : leerNumeroDecimal(objetivoRaw);

  const cajaResultado = document.getElementById('resultado');
  cajaResultado.classList.remove('oculto', 'aprobado', 'pendiente', 'reprobado');

  if (isNaN(escalaMax) || escalaMax <= 0) {
    cajaResultado.classList.add('reprobado');
    cajaResultado.innerHTML = `${prefijoMateria}⚠️ Ingresa una <strong>escala máxima</strong> válida mayor que 0 (por ejemplo: <strong>5.0</strong>, <strong>10.0</strong> o <strong>100</strong>).`;
    return;
  }

  if (isNaN(minima) || minima < 0 || minima > escalaMax) {
    cajaResultado.classList.add('reprobado');
    cajaResultado.innerHTML = `${prefijoMateria}⚠️ La <strong>nota mínima</strong> debe estar entre <strong>0</strong> y <strong>${escalaMax}</strong>.`;
    return;
  }

  if (objetivoRaw !== '' && (isNaN(objetivo) || objetivo < 0 || objetivo > escalaMax)) {
    cajaResultado.classList.add('reprobado');
    cajaResultado.innerHTML = `${prefijoMateria}⚠️ La <strong>nota objetivo</strong> debe estar entre <strong>0</strong> y <strong>${escalaMax}</strong>.`;
    return;
  }

  const filas = Array.from(document.querySelectorAll('#listaCortes .corte-item'));
  const cortesData = filas.map((fila, idx) => {
    const rawNota = fila.querySelector('.input-nota').value;
    const nota = leerNumeroDecimal(rawNota);
    const porc = leerNumeroDecimal(fila.querySelector('.input-porc').value);
    return {
      numero: idx + 1,
      rawNota: rawNota.trim(),
      nota,
      porc: isNaN(porc) ? 0 : porc
    };
  });

  const sumaPorcentajes = cortesData.reduce((acc, c) => acc + c.porc, 0);
  if (Math.abs(sumaPorcentajes - 100) > 0.001) {
    cajaResultado.classList.add('reprobado');
    cajaResultado.innerHTML = `${prefijoMateria}⚠️ Los porcentajes suman <strong>${sumaPorcentajes}%</strong>. Deben sumar exactamente <strong>100%</strong>.`;
    return;
  }

  for (const c of cortesData) {
    if (c.rawNota !== '' && (isNaN(c.nota) || c.nota < 0 || c.nota > escalaMax)) {
      cajaResultado.classList.add('reprobado');
      cajaResultado.innerHTML = `${prefijoMateria}⚠️ La nota del <strong>Corte ${c.numero}</strong> debe estar entre <strong>0</strong> y <strong>${escalaMax}</strong>.`;
      return;
    }
  }

  const faltantes = cortesData.filter((c) => c.rawNota === '');
  const ingresados = cortesData.filter((c) => c.rawNota !== '');

  if (ingresados.length === 0) {
    cajaResultado.classList.add('reprobado');
    cajaResultado.innerHTML = `${prefijoMateria}⚠️ Ingresa al menos una nota para calcular.`;
    return;
  }

  const acumulado = ingresados.reduce((acc, c) => acc + c.nota * (c.porc / 100), 0);
  const snapshot = obtenerEstadoActualParaHistorial();

  let extraObjetivoHtml = '';
  let extraObjetivoTexto = '';
  if (!isNaN(objetivo)) {
    const faltaObj = objetivo - acumulado;
    if (faltantes.length === 0) {
      extraObjetivoHtml = acumulado >= objetivo
        ? `<br>🎯 Meta (${objetivo}): ¡Cumplida!`
        : `<br>🎯 Meta (${objetivo}): te faltaron ${faltaObj.toFixed(2)} pts en la definitiva.`;
      extraObjetivoTexto = ` | Meta ${objetivo}: ${acumulado >= objetivo ? 'Cumplida' : `faltaron ${faltaObj.toFixed(2)}`}`;
    } else {
      const porcPendTotal = faltantes.reduce((acc, c) => acc + c.porc, 0);
      if (porcPendTotal > 0) {
        const necObj = faltaObj / (porcPendTotal / 100);
        if (necObj <= 0) {
          extraObjetivoHtml = `<br>🎯 Meta (${objetivo}): ¡Ya asegurada!`;
          extraObjetivoTexto = ` | Meta ${objetivo}: ya asegurada`;
        } else if (necObj > escalaMax) {
          extraObjetivoHtml = `<br>🎯 Meta (${objetivo}): necesitarías ${necObj.toFixed(2)} (supera ${escalaMax}).`;
          extraObjetivoTexto = ` | Meta ${objetivo}: necesita ${necObj.toFixed(2)} (supera ${escalaMax})`;
        } else {
          extraObjetivoHtml = `<br>🎯 Meta (${objetivo}): necesitas <strong>${necObj.toFixed(2)}</strong> en lo restante.`;
          extraObjetivoTexto = ` | Meta ${objetivo}: necesita ${necObj.toFixed(2)}`;
        }
      }
    }
  }

  // Caso 1: Todos los cortes tienen nota -> calcular definitiva
  if (faltantes.length === 0) {
    const aprobo = acumulado >= minima;
    if (aprobo) {
      cajaResultado.classList.add('aprobado');
      cajaResultado.innerHTML = `${prefijoMateria}✅ <strong>¡Aprobaste!</strong><br>Tu nota definitiva es: <strong>${acumulado.toFixed(2)}</strong> / ${escalaMax}${extraObjetivoHtml}`;
    } else {
      cajaResultado.classList.add('reprobado');
      cajaResultado.innerHTML = `${prefijoMateria}❌ <strong>No alcanzaste la nota mínima (${minima}).</strong><br>Tu definitiva es: <strong>${acumulado.toFixed(2)}</strong> / ${escalaMax}${extraObjetivoHtml}`;
    }

    const resumenHist = `Definitiva: ${acumulado.toFixed(2)} / ${escalaMax} (${aprobo ? 'Aprobado' : 'No aprobado'})${extraObjetivoTexto}`;
    ultimoResumenPlano = `${tituloMateria} — ${resumenHist}`;
    btnCopiar.classList.remove('oculto');
    agregarAlHistorial(materiaRaw, resumenHist, snapshot);

    mostrarProgresoYEscenarios({
      acumulado,
      minima,
      objetivo,
      escalaMax,
      faltantes: [],
      notaMinimaNecesariaUltimo: null
    });
    return;
  }

  // Caso 2: Queda 1 corte pendiente -> calcular cuánto necesita en ese corte
  if (faltantes.length === 1) {
    const cortePendiente = faltantes[0];
    if (cortePendiente.porc <= 0) {
      cajaResultado.classList.add('reprobado');
      cajaResultado.innerHTML = `${prefijoMateria}⚠️ El <strong>Corte ${cortePendiente.numero}</strong> tiene 0% de peso; asígnale un porcentaje mayor que 0.`;
      return;
    }

    const falta = minima - acumulado;
    const notaNecesaria = falta / (cortePendiente.porc / 100);
    let resumenHist = '';

    if (notaNecesaria <= 0) {
      cajaResultado.classList.add('aprobado');
      cajaResultado.innerHTML = `${prefijoMateria}🎉 <strong>¡Ya pasaste la materia!</strong><br>Llevas acumulado <strong>${acumulado.toFixed(2)}</strong> y la mínima es ${minima}.${extraObjetivoHtml}`;
      resumenHist = `Acumulado: ${acumulado.toFixed(2)} — Ya aprobado${extraObjetivoTexto}`;
    } else if (notaNecesaria > escalaMax) {
      cajaResultado.classList.add('reprobado');
      cajaResultado.innerHTML = `${prefijoMateria}😬 Llevas acumulado <strong>${acumulado.toFixed(2)}</strong>.<br>Necesitarías <strong>${notaNecesaria.toFixed(2)}</strong> en el Corte ${cortePendiente.numero}, lo cual supera la escala máxima de ${escalaMax}.${extraObjetivoHtml}`;
      resumenHist = `Acumulado: ${acumulado.toFixed(2)} — Necesita ${notaNecesaria.toFixed(2)} en Corte ${cortePendiente.numero} (supera ${escalaMax})${extraObjetivoTexto}`;
    } else {
      cajaResultado.classList.add('pendiente');
      cajaResultado.innerHTML = `${prefijoMateria}📊 Llevas acumulado: <strong>${acumulado.toFixed(2)}</strong><br>🎯 Necesitas sacar al menos <strong>${notaNecesaria.toFixed(2)}</strong> en el <strong>Corte ${cortePendiente.numero}</strong> (${cortePendiente.porc}%) para aprobar con ${minima}.${extraObjetivoHtml}`;
      resumenHist = `Acumulado: ${acumulado.toFixed(2)} — Necesita ${notaNecesaria.toFixed(2)} en Corte ${cortePendiente.numero}${extraObjetivoTexto}`;
    }

    ultimoResumenPlano = `${tituloMateria} — ${resumenHist}`;
    btnCopiar.classList.remove('oculto');
    agregarAlHistorial(materiaRaw, resumenHist, snapshot);

    mostrarProgresoYEscenarios({
      acumulado,
      minima,
      objetivo,
      escalaMax,
      faltantes,
      notaMinimaNecesariaUltimo: notaNecesaria
    });
    return;
  }

  // Caso 3: Quedan 2 o más cortes pendientes
  const porcRestante = faltantes.reduce((acc, c) => acc + c.porc, 0);
  cajaResultado.classList.add('pendiente');
  let resumenHist = '';

  if (porcRestante <= 0) {
    cajaResultado.innerHTML = `${prefijoMateria}📊 Llevas acumulado: <strong>${acumulado.toFixed(2)}</strong> (quedan ${faltantes.length} cortes sin nota).${extraObjetivoHtml}`;
    resumenHist = `Acumulado: ${acumulado.toFixed(2)} (${faltantes.length} cortes pendientes)${extraObjetivoTexto}`;
  } else {
    const promedioNecesario = (minima - acumulado) / (porcRestante / 100);
    if (promedioNecesario <= 0) {
      cajaResultado.innerHTML = `${prefijoMateria}🎉 <strong>¡Ya alcanzaste la nota mínima (${minima})!</strong><br>Llevas acumulado <strong>${acumulado.toFixed(2)}</strong>.${extraObjetivoHtml}`;
      resumenHist = `Acumulado: ${acumulado.toFixed(2)} — Meta alcanzada${extraObjetivoTexto}`;
    } else if (promedioNecesario > escalaMax) {
      cajaResultado.innerHTML = `${prefijoMateria}😬 Llevas acumulado <strong>${acumulado.toFixed(2)}</strong>.<br>Necesitarías un promedio de <strong>${promedioNecesario.toFixed(2)}</strong> en los ${faltantes.length} cortes restantes (supera ${escalaMax}).${extraObjetivoHtml}`;
      resumenHist = `Acumulado: ${acumulado.toFixed(2)} — Promedio necesario: ${promedioNecesario.toFixed(2)} en ${faltantes.length} cortes${extraObjetivoTexto}`;
    } else {
      cajaResultado.innerHTML = `${prefijoMateria}📊 Llevas acumulado: <strong>${acumulado.toFixed(2)}</strong><br>🎯 Necesitas un promedio de <strong>${promedioNecesario.toFixed(2)}</strong> en los ${faltantes.length} cortes restantes (${porcRestante}%) para llegar a ${minima}.${extraObjetivoHtml}`;
      resumenHist = `Acumulado: ${acumulado.toFixed(2)} — Promedio necesario: ${promedioNecesario.toFixed(2)} en ${faltantes.length} cortes${extraObjetivoTexto}`;
    }
  }

  ultimoResumenPlano = `${tituloMateria} — ${resumenHist}`;
  btnCopiar.classList.remove('oculto');
  agregarAlHistorial(materiaRaw, resumenHist, snapshot);

  mostrarProgresoYEscenarios({
    acumulado,
    minima,
    objetivo,
    escalaMax,
    faltantes,
    notaMinimaNecesariaUltimo: null
  });
}

// Inicialización al cargar la página
(function iniciarApp() {
  const cargoBorrador = cargarBorrador();
  if (!cargoBorrador) {
    inicializarCortesPorDefecto();
  }

  cargarHistorial();
  configurarRastroArcoiris();
  configurarEventosInteractivos();
  configurarGuardadoAutomatico();

  const sonidoGuardado = localStorage.getItem('sonidoActivo');
  if (sonidoGuardado !== null) {
    sonidoActivo = sonidoGuardado === 'true';
  }
  actualizarBotonSonido();

  const fuenteGuardada = localStorage.getItem('fuenteSeleccionada') || 'sans';
  const fondoGuardado = localStorage.getItem('fondoSeleccionado') || 'suave';
  cambiarFuente(fuenteGuardada);
  cambiarFondo(fondoGuardado);
})();