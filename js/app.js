/* Peta web FP SIG Sleman. Built on the qgis2web (OpenLayers) export: vector layers
   come from layers/*.js as exported; rasters are paletted PNG overlays (data/rasters.js);
   statistics in data/stats.js were computed from the exported layers on a 20 m grid. */
(function () {
  'use strict';
  var S = window.FP_STATS, R = window.FP_RASTERS;
  var nf1 = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  var nf0 = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
  var FONT = 'Poppins, system-ui, sans-serif';
  var NAVY = '#142b45';

  // ------------------------------------------------------------------ class definitions
  var LULC = S.names.map(function (n, i) { return { v: i, name: n, color: S.colors[i] }; });
  var THEMES = {
    lulc2018: { label: 'Tutupan lahan 2018', title: 'Tutupan lahan 2018', classes: LULC },
    lulc2026: { label: 'Tutupan lahan 2026', title: 'Tutupan lahan 2026', classes: LULC },
    perubahan: { label: 'Perubahan 2018–2026', title: 'Perubahan 2018–2026', classes: [
      { name: 'Menjadi permukiman', color: '#d1477a' },
      { name: 'Perubahan lain', color: '#e3b448' },
      { name: 'Tetap', color: '#cfd5d3' }] },
    potensi: { label: 'Potensi perluasan permukiman', title: 'Potensi perluasan permukiman', classes: [
      { name: 'Sangat tinggi', color: S.potensi_colors['5'] },
      { name: 'Tinggi', color: S.potensi_colors['4'] },
      { name: 'Sedang', color: S.potensi_colors['3'] },
      { name: 'Rendah', color: S.potensi_colors['2'] },
      { name: 'Sangat rendah', color: S.potensi_colors['1'] },
      { name: 'Dikeluarkan (air, permukiman 2026)', color: S.potensi_colors['0'] }] },
    none: { label: 'Tidak ada', classes: [] }
  };
  var KAP_MODES = {
    batas: { label: 'Batas saja' },
    konv: { label: 'Konversi ke permukiman (% luas)', field: 'konv_pct', unit: '%', title: 'Konversi ke permukiman 2018–2026 (% luas kapanewon)' },
    pp: { label: 'Kenaikan permukiman (poin persen)', field: 'pmk_pp', unit: ' pp', title: 'Kenaikan porsi permukiman 2018–2026 (poin persen)' }
  };
  var SEQ = ['#f1eef6', '#d7b5d8', '#df65b0', '#dd1c77', '#980043'];
  var BASEMAPS = {
    positron: { label: 'CARTO Positron (terang)', url: 'https://{a-d}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png',
      attr: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors © <a href="https://carto.com/attributions">CARTO</a>' },
    voyager: { label: 'CARTO Voyager (jalan)', url: 'https://{a-d}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png',
      attr: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors © <a href="https://carto.com/attributions">CARTO</a>' },
    esri: { label: 'Citra satelit (Esri)', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      attr: 'Tiles © Esri; Esri, Maxar, Earthstar Geographics' }
  };

  // ------------------------------------------------------------------ helpers
  function hexToRgb(h) { h = h.replace('#', ''); return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)]; }
  function rgba(h, a) { var c = hexToRgb(h); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function el(tag, attrs, html) { var e = document.createElement(tag); for (var k in attrs || {}) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function legendRow(color, label, kind) { return '<div class="row"><span class="sw ' + (kind || '') + '" style="--c:' + color + '"></span>' + esc(label) + '</div>'; }

  function jenks(values, k) {
    var v = values.slice().sort(function (a, b) { return a - b; }), n = v.length;
    if (n <= k) return v;
    var lower = [], variance = [], i, j, m;
    for (i = 0; i <= n; i++) { lower.push(new Array(k + 1).fill(0)); variance.push(new Array(k + 1).fill(Infinity)); }
    for (j = 1; j <= k; j++) { lower[1][j] = 1; variance[1][j] = 0; }
    for (m = 2; m <= n; m++) {
      var s1 = 0, s2 = 0, w = 0, vv = 0;
      for (var l = 1; l <= m; l++) {
        var i3 = m - l + 1, val = v[i3 - 1];
        s2 += val * val; s1 += val; w++; vv = s2 - (s1 * s1) / w;
        var i4 = i3 - 1;
        if (i4 !== 0) for (j = 2; j <= k; j++) if (variance[m][j] >= vv + variance[i4][j - 1]) { lower[m][j] = i3; variance[m][j] = vv + variance[i4][j - 1]; }
      }
      lower[m][1] = 1; variance[m][1] = vv;
    }
    var breaks = new Array(k + 1); breaks[k] = v[n - 1]; breaks[0] = v[0];
    var kk = n;
    for (j = k; j >= 2; j--) { var id = lower[kk][j] - 2; breaks[j - 1] = v[id]; kk = lower[kk][j] - 1; }
    return breaks;
  }

  // ------------------------------------------------------------------ stats join
  var KSTAT = {};
  S.kapanewon.forEach(function (k) { KSTAT[k.nama] = k; });

  // ------------------------------------------------------------------ map
  var baseLayer = new ol.layer.Tile({ source: null, zIndex: 0 });
  function setBasemap(key) {
    var b = BASEMAPS[key];
    baseLayer.setSource(new ol.source.XYZ({ url: b.url, attributions: b.attr, maxZoom: 19, crossOrigin: 'anonymous' }));
  }

  var rasterLayers = {};
  Object.keys(R).forEach(function (k) {
    rasterLayers[k] = new ol.layer.Image({
      visible: false, opacity: 0.85, zIndex: 1,
      source: new ol.source.ImageStatic({ url: R[k].src, imageExtent: R[k].extent, projection: 'EPSG:3857', interpolate: false })
    });
  });

  var gj = new ol.format.GeoJSON();
  var readOpts = { dataProjection: 'EPSG:4326', featureProjection: 'EPSG:3857' };
  var kapSource = new ol.source.Vector({ features: gj.readFeatures(json_KapanewonBerdasarkanLuasKonversikePermukiman_3, readOpts) });
  var ringSource = new ol.source.Vector({ features: gj.readFeatures(json_BufferJalanTol_1, readOpts) });
  var tolSource = new ol.source.Vector({ features: gj.readFeatures(json_JalanTol_2, readOpts) });

  var kapMode = 'batas', kapBreaks = null, hoverName = null;
  function kapColor(val) {
    if (!kapBreaks) return 'rgba(0,0,0,0)';
    for (var i = 1; i < kapBreaks.length; i++) if (val <= kapBreaks[i] + 1e-9) return SEQ[i - 1];
    return SEQ[SEQ.length - 1];
  }
  var kapLayer = new ol.layer.Vector({
    source: kapSource, zIndex: 3,
    style: function (f, res) {
      var name = f.get('Kapanewon'), st = KSTAT[name] || {}, mode = KAP_MODES[kapMode];
      var hover = name === hoverName;
      var fill = mode.field ? rgba(kapColor(st[mode.field]), 0.82) : 'rgba(0,0,0,0)';
      return new ol.style.Style({
        fill: new ol.style.Fill({ color: hover && !mode.field ? 'rgba(20,43,69,.08)' : fill }),
        stroke: new ol.style.Stroke({ color: hover ? NAVY : 'rgba(20,43,69,.75)', width: hover ? 2.6 : 1.1 }),
        text: res < 90 ? new ol.style.Text({
          text: name, font: '600 11px ' + FONT, fill: new ol.style.Fill({ color: NAVY }),
          stroke: new ol.style.Stroke({ color: 'rgba(255,255,255,.9)', width: 3 }), overflow: true
        }) : undefined
      });
    }
  });
  var RING = { 1000: ['0–1 km', 0.30], 2000: ['1–2 km', 0.18], 3000: ['2–3 km', 0.08] };
  var ringLayer = new ol.layer.Vector({
    source: ringSource, zIndex: 2, visible: false,
    style: function (f) {
      var r = RING[f.get('mrb_dist')] || ['', 0.05];
      return new ol.style.Style({ fill: new ol.style.Fill({ color: rgba('#0f766e', r[1]) }), stroke: new ol.style.Stroke({ color: rgba('#0f766e', 0.7), width: 1 }) });
    }
  });
  var tolLayer = new ol.layer.Vector({
    source: tolSource, zIndex: 4,
    style: [new ol.style.Style({ stroke: new ol.style.Stroke({ color: '#fff', width: 6 }) }),
            new ol.style.Style({ stroke: new ol.style.Stroke({ color: NAVY, width: 3 }) })]
  });

  var popupEl = document.getElementById('popup');
  var popup = new ol.Overlay({ element: popupEl, autoPan: { animation: { duration: 200 } }, positioning: 'bottom-left', offset: [0, 0] });
  var map = new ol.Map({
    target: 'map',
    layers: [baseLayer].concat(Object.keys(rasterLayers).map(function (k) { return rasterLayers[k]; })).concat([ringLayer, kapLayer, tolLayer]),
    overlays: [popup],
    controls: ol.control.defaults.defaults({ attributionOptions: { collapsible: false } }).extend([new ol.control.ScaleLine()]),
    view: new ol.View({ center: [0, 0], zoom: 2, maxZoom: 18 })
  });
  var homeExtent = kapSource.getExtent();
  function goHome() { map.getView().fit(homeExtent, { padding: [30, 30, 30, 30], duration: 0 }); }
  goHome();
  document.getElementById('btn-home').addEventListener('click', function () {
    map.getView().fit(homeExtent, { padding: [30, 30, 30, 30], duration: 300 });
  });

  // ------------------------------------------------------------------ controls
  function radios(containerId, name, options, current, onChange) {
    var box = document.getElementById(containerId);
    Object.keys(options).forEach(function (key) {
      var id = name + '-' + key;
      var lab = el('label', { for: id });
      var inp = el('input', { type: 'radio', name: name, id: id, value: key });
      if (key === current) inp.checked = true;
      inp.addEventListener('change', function () { if (inp.checked) onChange(key); });
      lab.appendChild(inp);
      lab.appendChild(document.createTextNode(' ' + options[key].label));
      box.appendChild(lab);
    });
  }

  var theme = 'perubahan';
  var opacityInput = document.getElementById('opacity');
  function setTheme(key, fromKap) {
    theme = key;
    if (typeof closePopup === 'function') closePopup();
    if (key !== 'none' && KAP_MODES[kapMode].field && !fromKap) { document.getElementById('kap-batas').checked = true; setKapMode('batas', true); }
    Object.keys(rasterLayers).forEach(function (k) { rasterLayers[k].setVisible(k === key); rasterLayers[k].setOpacity(opacityInput.value / 100); });
    var t = THEMES[key], html = '';
    if (t.classes.length) {
      html = '<div class="title">' + esc(t.title) + '</div>' + t.classes.map(function (c) { return legendRow(c.color, c.name); }).join('');
    }
    document.getElementById('legend-raster').innerHTML = html;
    opacityInput.disabled = key === 'none';
  }
  opacityInput.addEventListener('input', function () {
    document.getElementById('opacity-out').textContent = opacityInput.value + '%';
    if (rasterLayers[theme]) rasterLayers[theme].setOpacity(opacityInput.value / 100);
  });

  function setKapMode(key, fromTheme) {
    kapMode = key;
    if (KAP_MODES[key].field && theme !== 'none' && !fromTheme) { document.getElementById('theme-none').checked = true; setTheme('none', true); }
    var m = KAP_MODES[key], html = '';
    if (m.field) {
      kapBreaks = jenks(S.kapanewon.map(function (k) { return k[m.field]; }), 5);
      html = '<div class="title">' + esc(m.title) + '</div>';
      for (var i = SEQ.length - 1; i >= 0; i--) {
        html += legendRow(SEQ[i], nf1.format(kapBreaks[i]) + ' – ' + nf1.format(kapBreaks[i + 1]) + m.unit);
      }
      html += '<div class="row small">Klasifikasi natural breaks (Jenks), 5 kelas</div>';
    } else {
      kapBreaks = null;
      html = legendRow('rgba(20,43,69,.75)', 'Batas kapanewon', 'line');
    }
    document.getElementById('legend-kap').innerHTML = html;
    kapLayer.changed();
  }

  function renderRingLegend() {
    var on = ringLayer.getVisible();
    document.getElementById('legend-ring').innerHTML = on ? Object.keys(RING).map(function (d) {
      return legendRow(rgba('#0f766e', RING[d][1] + 0.1), RING[d][0] + ' dari tol');
    }).join('') : '';
  }
  document.getElementById('chk-tol').addEventListener('change', function (e) { tolLayer.setVisible(e.target.checked); });
  document.getElementById('chk-ring').addEventListener('change', function (e) { ringLayer.setVisible(e.target.checked); renderRingLegend(); });

  var themeOpts = {}; ['perubahan', 'lulc2018', 'lulc2026', 'potensi', 'none'].forEach(function (k) { themeOpts[k] = THEMES[k]; });
  radios('thematic', 'theme', themeOpts, theme, setTheme);
  radios('kapmode', 'kap', KAP_MODES, kapMode, setKapMode);
  radios('basemap', 'base', BASEMAPS, 'positron', setBasemap);
  setBasemap('positron'); setTheme(theme, true); setKapMode(kapMode, true); renderRingLegend();

  // ------------------------------------------------------------------ raster value lookup (data URI images are readable on file:// too)
  var pixelCache = {};
  function rasterCanvas(key, cb) {
    if (pixelCache[key]) return cb(pixelCache[key]);
    var img = new Image();
    img.onload = function () {
      var c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      var ctx = c.getContext('2d', { willReadFrequently: true }); ctx.drawImage(img, 0, 0);
      pixelCache[key] = { ctx: ctx, w: img.width, h: img.height }; cb(pixelCache[key]);
    };
    img.src = R[key].src;
  }
  function rasterClassAt(key, coord, cb) {
    if (!R[key]) return cb(null);
    var e = R[key].extent;
    rasterCanvas(key, function (p) {
      var col = Math.floor((coord[0] - e[0]) / (e[2] - e[0]) * p.w), row = Math.floor((e[3] - coord[1]) / (e[3] - e[1]) * p.h);
      if (col < 0 || row < 0 || col >= p.w || row >= p.h) return cb(null);
      var d = p.ctx.getImageData(col, row, 1, 1).data;
      if (d[3] < 128) return cb(null);
      var best = null, bd = 1e9;
      THEMES[key].classes.forEach(function (c) {
        var q = hexToRgb(c.color), dd = Math.abs(q[0] - d[0]) + Math.abs(q[1] - d[1]) + Math.abs(q[2] - d[2]);
        if (dd < bd) { bd = dd; best = c; }
      });
      cb(bd < 30 ? best : null);
    });
  }

  // ------------------------------------------------------------------ popup
  function closePopup() { popupEl.classList.remove('open'); popup.setPosition(undefined); }
  document.getElementById('popup-close').addEventListener('click', closePopup);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closePopup(); });

  function showInfo(coord) {
    var feats = kapSource.getFeaturesAtCoordinate(coord);
    var rings = ringLayer.getVisible() ? ringSource.getFeaturesAtCoordinate(coord) : [];
    var html = '';
    var k = feats.length ? KSTAT[feats[0].get('Kapanewon')] : null;
    if (k) {
      html += '<div class="pp-h">Kapanewon ' + esc(k.nama) + '</div><table class="pp-t">' +
        '<tr><td>Luas valid</td><td>' + nf0.format(k.luas_valid_ha) + ' ha</td></tr>' +
        '<tr><td>Permukiman 2018</td><td>' + nf1.format(k.pmk18_pct) + '%</td></tr>' +
        '<tr><td>Permukiman 2026</td><td>' + nf1.format(k.pmk26_pct) + '%</td></tr>' +
        '<tr><td>Kenaikan permukiman</td><td>+' + nf1.format(k.pmk_pp) + ' pp</td></tr>' +
        '<tr><td>Konversi ke permukiman</td><td>' + nf0.format(k.konv_ha) + ' ha (' + nf1.format(k.konv_pct) + '%)</td></tr></table>';
    }
    if (rings.length) {
      var r = RING[rings[0].get('mrb_dist')];
      html += '<div class="pp-sec">Koridor tol</div><div>' + (r ? r[0] : '') + ' dari trase tol</div>';
    }
    var finish = function (cls) {
      if (cls) html = '<div class="pp-sec" style="margin-top:0">' + esc(THEMES[theme].title) + '</div><div class="pp-cls"><span class="sw" style="--c:' + cls.color + '"></span>' + esc(cls.name) + '</div>' + (html ? '<div style="height:6px"></div>' + html : '');
      if (!html) return closePopup();
      document.getElementById('popup-content').innerHTML = html;
      popupEl.classList.add('open');
      popup.setPosition(coord);
    };
    if (theme !== 'none') rasterClassAt(theme, coord, finish); else finish(null);
  }
  map.on('singleclick', function (evt) { showInfo(evt.coordinate); });
  map.on('pointermove', function (evt) {
    if (evt.dragging) return;
    var f = map.forEachFeatureAtPixel(evt.pixel, function (ft, layer) { return layer === kapLayer ? ft : null; });
    var name = f ? f.get('Kapanewon') : null;
    if (name !== hoverName) { hoverName = name; kapLayer.changed(); }
    map.getTargetElement().style.cursor = name ? 'pointer' : '';
  });

  function zoomToKap(name) {
    var f = kapSource.getFeatures().filter(function (x) { return x.get('Kapanewon') === name; })[0];
    if (!f) return;
    selectTab('peta');
    map.getView().fit(f.getGeometry().getExtent(), { padding: [50, 50, 50, 50], duration: 350 });
    var ext = f.getGeometry().getInteriorPoints ? f.getGeometry().getInteriorPoints().getCoordinates()[0] : ol.extent.getCenter(f.getGeometry().getExtent());
    setTimeout(function () { showInfo(ext.slice(0, 2)); }, 380);
  }

  // ------------------------------------------------------------------ tabs
  var tabs = ['peta', 'grafik', 'info'], chartsDrawn = false;
  function selectTab(name) {
    tabs.forEach(function (t) {
      var b = document.getElementById('tab-' + t), p = document.getElementById('pane-' + t), on = t === name;
      b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; p.hidden = !on;
    });
    if (name === 'grafik') { if (!chartsDrawn) { drawCharts(); chartsDrawn = true; } else resizeCharts(); }
    if (name === 'peta') setTimeout(function () { map.updateSize(); }, 0);
  }
  tabs.forEach(function (t, i) {
    var b = document.getElementById('tab-' + t);
    b.addEventListener('click', function () { selectTab(t); });
    b.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        var n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
        selectTab(n); document.getElementById('tab-' + n).focus();
      }
    });
  });
  var panel = document.getElementById('panel'), btnPanel = document.getElementById('btn-panel');
  btnPanel.addEventListener('click', function () {
    var c = panel.classList.toggle('collapsed'); btnPanel.setAttribute('aria-expanded', !c);
    setTimeout(function () { map.updateSize(); }, 50);
  });

  // ------------------------------------------------------------------ charts (Plotly)
  var CFG = { displaylogo: false, responsive: true, modeBarButtonsToRemove: ['select2d', 'lasso2d', 'autoScale2d', 'toggleSpikelines'], locale: 'id' };
  function base(h, extra) {
    var l = { height: h, margin: { l: 56, r: 14, t: 8, b: 40 }, font: { family: FONT, size: 11, color: '#334155' },
      paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)', separators: ',.',
      xaxis: { gridcolor: '#e2e8f0', zeroline: false, automargin: true }, yaxis: { gridcolor: '#e2e8f0', zeroline: false, automargin: true },
      hoverlabel: { font: { family: FONT } }, showlegend: false };
    for (var k in extra || {}) l[k] = extra[k];
    return l;
  }
  var chartIds = ['ch-konv', 'ch-pmk', 'ch-lulc', 'ch-ring', 'ch-trans', 'ch-pot'];
  function resizeCharts() { chartIds.forEach(function (id) { var d = document.getElementById(id); if (d && d.data) Plotly.Plots.resize(d); }); }

  function drawCharts() {
    var ks = S.kapanewon.slice().sort(function (a, b) { return a.konv_pct - b.konv_pct; });
    Plotly.newPlot('ch-konv', [{
      type: 'bar', orientation: 'h', y: ks.map(function (k) { return k.nama; }), x: ks.map(function (k) { return k.konv_pct; }),
      marker: { color: '#d1477a' }, text: ks.map(function (k) { return nf1.format(k.konv_pct) + '%'; }), textposition: 'outside', cliponaxis: false,
      customdata: ks.map(function (k) { return [nf0.format(k.konv_ha), nf0.format(k.luas_valid_ha)]; }),
      hovertemplate: '<b>%{y}</b><br>%{x:.1f}% luas kapanewon<br>%{customdata[0]} ha dari %{customdata[1]} ha<extra></extra>'
    }], base(430, { margin: { l: 90, r: 14, t: 8, b: 40 }, xaxis: { title: { text: '% luas kapanewon' }, gridcolor: '#e2e8f0', range: [0, Math.max.apply(null, ks.map(function (k) { return k.konv_pct; })) * 1.18] } }), CFG);
    document.getElementById('ch-konv').on('plotly_click', function (ev) { zoomToKap(ev.points[0].y); });

    var kp = S.kapanewon.slice().sort(function (a, b) { return a.pmk26_pct - b.pmk26_pct; });
    var segX = [], segY = [];
    kp.forEach(function (k) { segX.push(k.pmk18_pct, k.pmk26_pct, null); segY.push(k.nama, k.nama, null); });
    Plotly.newPlot('ch-pmk', [
      { type: 'scatter', mode: 'lines', x: segX, y: segY, line: { color: '#cbd5e1', width: 3 }, hoverinfo: 'skip', showlegend: false },
      { type: 'scatter', mode: 'markers', name: '2018', x: kp.map(function (k) { return k.pmk18_pct; }), y: kp.map(function (k) { return k.nama; }),
        marker: { size: 9, color: '#fff', line: { color: '#64748b', width: 2 } }, hovertemplate: '%{y} 2018: %{x:.1f}%<extra></extra>' },
      { type: 'scatter', mode: 'markers', name: '2026', x: kp.map(function (k) { return k.pmk26_pct; }), y: kp.map(function (k) { return k.nama; }),
        marker: { size: 10, color: NAVY }, hovertemplate: '%{y} 2026: %{x:.1f}%<extra></extra>' }
    ], base(430, { showlegend: true, legend: { orientation: 'h', y: 1.06, x: 0 }, margin: { l: 90, r: 14, t: 26, b: 40 },
      xaxis: { title: { text: '% permukiman' }, gridcolor: '#e2e8f0', ticksuffix: '%' } }), CFG);

    Plotly.newPlot('ch-lulc', ['2018', '2026'].map(function (y) {
      return { type: 'bar', name: y, x: ['Badan<br>Air', 'Permu-<br>kiman', 'Vegetasi', 'Pertanian', 'Tanah<br>Kosong'], y: S.lulc_ha[y], marker: { color: y === '2018' ? '#a8b8c8' : NAVY },
        hovertemplate: '%{x} ' + y + ': %{y:,.0f} ha<extra></extra>' };
    }), base(300, { barmode: 'group', bargap: 0.25, showlegend: true, legend: { orientation: 'h', y: 1.12, x: 0 }, margin: { l: 56, r: 10, t: 26, b: 44 }, xaxis: { tickangle: 0 },
      yaxis: { title: { text: 'ha' }, gridcolor: '#e2e8f0', tickformat: ',.0f' } }), CFG);

    var ringOrder = S.ring.filter(function (r) { return r.jarak_m > 0; }).sort(function (a, b) { return a.jarak_m - b.jarak_m; })
      .concat(S.ring.filter(function (r) { return r.jarak_m === 0; }));
    var ringLbl = ringOrder.map(function (r) { return r.jarak_m ? (r.jarak_m / 1000 - 1) + '–' + (r.jarak_m / 1000) + ' km' : '> 3 km'; });
    Plotly.newPlot('ch-ring', [{
      type: 'bar', x: ringLbl, y: ringOrder.map(function (r) { return r.konv_pct; }),
      marker: { color: ['#0f766e', '#2a9d8f', '#6cc3b9', '#c3cfd9'] },
      text: ringOrder.map(function (r) { return nf1.format(r.konv_pct) + '%'; }), textposition: 'outside', cliponaxis: false,
      customdata: ringOrder.map(function (r) { return [nf0.format(r.konv_ha), nf0.format(r.luas_ring_ha)]; }),
      hovertemplate: '%{x}: %{y:.1f}%<br>%{customdata[0]} ha dari %{customdata[1]} ha<extra></extra>'
    }], base(280, { yaxis: { title: { text: '% luas ring' }, gridcolor: '#e2e8f0', range: [0, Math.max.apply(null, ringOrder.map(function (r) { return r.konv_pct; })) * 1.2] } }), CFG);

    var short = ['Air', 'Permu-<br>kiman', 'Vege-<br>tasi', 'Perta-<br>nian', 'Tanah<br>kosong'];
    var z = S.transisi_ha;
    Plotly.newPlot('ch-trans', [{
      type: 'heatmap', z: z, x: short, y: short, colorscale: [[0, '#f8fafc'], [0.15, '#c7d8ea'], [1, NAVY]], showscale: false,
      text: z.map(function (r) { return r.map(function (v) { return nf0.format(v); }); }), texttemplate: '%{text}', textfont: { size: 10 },
      hovertemplate: '2018 %{y} → 2026 %{x}<br>%{text} ha<extra></extra>', xgap: 2, ygap: 2
    }], base(330, { margin: { l: 70, r: 10, t: 8, b: 60 }, yaxis: { autorange: 'reversed', title: { text: '2018' }, automargin: true },
      xaxis: { title: { text: '2026' }, side: 'bottom', automargin: true, tickangle: 0 } }), CFG);

    var potNames = ['Sangat<br>rendah', 'Rendah', 'Sedang', 'Tinggi', 'Sangat<br>tinggi'];
    Plotly.newPlot('ch-pot', [{
      type: 'bar', x: potNames, y: S.potensi_ha.slice(1),
      marker: { color: [1, 2, 3, 4, 5].map(function (i) { return S.potensi_colors[String(i)]; }), line: { color: '#94a3b8', width: 0.5 } },
      text: S.potensi_ha.slice(1).map(function (v) { return nf0.format(v); }), textposition: 'outside', cliponaxis: false,
      hovertemplate: '%{x}: %{y:,.0f} ha<extra></extra>'
    }], base(280, { xaxis: { tickangle: 0 }, yaxis: { title: { text: 'ha' }, gridcolor: '#e2e8f0', tickformat: ',.0f', range: [0, Math.max.apply(null, S.potensi_ha.slice(1)) * 1.18] } }), CFG);
  }
})();
