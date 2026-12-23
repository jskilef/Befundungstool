/* DOM adapter. The editor owns storage, undo and transfer; this module owns only MRA UI. */
(function (root) {
  'use strict';
  const A = root.MRAAnatomy, E = root.MRAEngine;

  function el(tag, text, attrs = {}) {
    const n = document.createElement(tag);
    if (text != null) n.textContent = text;
    Object.entries(attrs).forEach(([key, value]) => {
      if (key === 'class') n.className = value;
      else if (key === 'checked' || key === 'open' || key === 'disabled') n[key] = value;
      else n.setAttribute(key, value);
    });
    return n;
  }

  function button(text, action, attrs = {}) {
    const b = el('button', text, { type: 'button', ...attrs });
    b.onclick = action;
    return b;
  }

  function select(labelText, items, value, handler, attrs = {}) {
    const label = el('label', labelText), input = el('select', null, attrs);
    items.forEach(([v, text]) => input.append(el('option', text, { value: v })));
    input.value = value;
    input.onchange = () => handler(input.value);
    label.append(input);
    return label;
  }

  function textField(title, value, handler, attrs = {}) {
    const label = el('label', title), input = el('input', null, { type: 'text', ...attrs });
    input.value = value;
    input.oninput = () => handler(input.value);
    label.append(input);
    return label;
  }

  function checkbox(title, checked, handler, attrs = {}) {
    const label = el('label', null, { class: 'mra-check' }), input = el('input', null, { type: 'checkbox', checked, ...attrs });
    input.onchange = () => handler(input.checked);
    label.append(input, document.createTextNode(title));
    return label;
  }

  const statusSymbols = { pending: '○', normal: '✓', variant: '~', abnormal: '!', unassessable: '?' };

  function mount(host, bridge) {
    const opened = new Set();
    let query = '';
    const get = () => bridge.getState();
    let latest;

    const panel = el('details', null, { class: 'card mra-panel', id: 'mraPanel' });
    const summary = el('summary', '');
    panel.append(summary);
    const modality = select('Modalität', E.config.modalities, get().modality, value => commit(s => { s.modality = value; }), { id: 'mraModality' });
    const layout = select('Gliederung des Befunds', E.config.layouts, get().layout, value => commit(s => { s.layout = value; }), { id: 'mraLayout' });
    panel.append(modality, layout);
    const intro = el('p', 'Zuerst ausschließlich die untersuchten Regionen auswählen. Ohne ausdrückliche Beurteilung entstehen keine Normalbefunde.', { class: 'hint' });
    panel.append(intro);
    const regions = el('div', null, { class: 'mra-regions', id: 'mraRegions' });
    panel.append(regions);

    const tools = el('div', null, { class: 'mra-actions' }), stats = el('span', '', { id: 'mraStats', role: 'status' });
    tools.append(
      button('Alle untersuchten Gefäße unauffällig', () => bulk(null), { id: 'mraAllNormal' }),
      button('Untersuchung zurücksetzen', () => {
        if (get().regions.length && !confirm(E.modalityLabel(get()) + ' vollständig zurücksetzen? Die Texte im Befundeditor bleiben erhalten.')) return;
        bridge.setState(E.resetState(get()));
        render();
      }, { id: 'mraReset' })
    );
    panel.append(tools, stats);

    const search = el('input', null, { type: 'search', placeholder: 'Gefäß suchen …', 'aria-label': 'Gefäß suchen', id: 'mraSearch' });
    search.oninput = () => {
      query = search.value.toLocaleLowerCase('de');
      renderVessels();
    };
    panel.append(search);
    const legend = el('p', '○ Noch nicht beurteilt · ✓ Unauffällig · ~ Normvariante · ! Pathologisch · ? Nicht beurteilbar. Optionale Abschnitte bitte einzeln beurteilen.', { class: 'hint' });
    panel.append(legend);
    const matrix = el('div', null, { id: 'mraVessels' });
    panel.append(matrix);
    const syndromeSection = el('section', null, { class: 'mra-region', id: 'mraAorticSyndromes' });
    panel.append(syndromeSection);
    const bypassSection = el('section', null, { class: 'mra-region', id: 'mraBypasses' });
    panel.append(bypassSection);
    const endograftSection = el('section', null, { class: 'mra-region', id: 'mraEndografts' });
    panel.append(endograftSection);

    const preview = el('section', null, { class: 'mra-preview' });
    preview.append(el('h3', 'Live-Vorschau · deutsche Befundtexte'));
    const warning = el('div', '', { id: 'mraWarnings', role: 'status', class: 'mra-warning' });
    preview.append(warning);
    const diameterNotice = el('div', '', { id: 'mraDiameterNotice', role: 'status', class: 'mra-warning' });
    preview.append(diameterNotice);
    const pending = el('div', '', { id: 'mraManualNotice', role: 'status', class: 'mra-warning' });
    preview.append(pending);
    const bLabel = el('label', 'Befund', { for: 'mraBefund' }), bText = el('textarea', null, { id: 'mraBefund', rows: '6' });
    bLabel.append(bText);
    const jLabel = el('label', 'Beurteilung', { for: 'mraBeurteilung' }), jText = el('textarea', null, { id: 'mraBeurteilung', rows: '4' });
    jLabel.append(jText);
    preview.append(bLabel, jLabel);
    for (const [field, input] of [['befund', bText], ['beurteilung', jText]]) {
      input.oninput = () => {
        const s = E.sanitize(get());
        s.preview[field] = input.value;
        bridge.setState(E.syncPreview(s));
        renderPreview();
      };
    }

    const previewActions = el('div', null, { class: 'mra-actions' });
    previewActions.append(
      button('Vorschau neu generieren', () => {
        const s = E.sanitize(get());
        const edited = s.preview.befund !== s.preview.lastBefund || s.preview.beurteilung !== s.preview.lastBeurteilung;
        if (edited && !confirm('Manuell bearbeitete Vorschautexte durch die aktuelle Generierung ersetzen?')) return;
        const g = E.generate(s);
        s.preview = { befund: g.befund, beurteilung: g.beurteilung, lastBefund: g.befund, lastBeurteilung: g.beurteilung, pending: false };
        bridge.setState(s);
        renderPreview();
      }, { id: 'mraRegenerate' }),
      button('In Befund und Beurteilung übernehmen', () => { transferDialog.showModal(); }, { id: 'mraTransfer', class: 'primary' }),
      button('Befund kopieren', () => bridge.copy(bText.value)),
      button('Beurteilung kopieren', () => bridge.copy(jText.value))
    );
    preview.append(previewActions, el('p', 'Strukturänderungen aktualisieren die Vorschau. Manuell bearbeitete Vorschautexte und bereits übernommene Editor-Texte werden nicht automatisch überschrieben. Die vorhandene Option „Entwurf auf diesem Gerät speichern“ speichert auch die Gefäßbefunde.', { class: 'hint' }));
    panel.append(preview);
    host.append(panel);

    const transferDialog = el('dialog', null, { id: 'mraTransferDialog' });
    transferDialog.append(
      el('h2', 'Texte in den Befundeditor übernehmen'),
      el('p', 'Ziel: die vorhandenen Felder „Befund“ und „Beurteilung“. Dabei wird die strukturierte Vorlage geöffnet. Andere Vorlagen behalten ihre Texte.')
    );
    const modeLabel = el('label', 'Übernahmemodus'), mode = el('select', null, { id: 'mraTransferMode' });
    mode.append(
      el('option', 'An vorhandene Texte anhängen', { value: 'append' }),
      el('option', 'Vorhandene Texte ersetzen', { value: 'replace' })
    );
    modeLabel.append(mode);
    const transferError = el('p', '', { id: 'mraTransferError', role: 'status' });
    const transferActions = el('div', null, { class: 'dialog-actions' });
    transferActions.append(
      button('Abbrechen', () => transferDialog.close()),
      button('Übernehmen', () => {
        const g = E.generate(get());
        if (g.issues.length) {
          transferError.textContent = 'Bitte zuerst die Eingabewidersprüche korrigieren.';
          return;
        }
        if (get().preview.pending) {
          transferError.textContent = 'Die Vorschau wurde manuell bearbeitet. Bitte zunächst über „Vorschau neu generieren“ mit den aktuellen Gefäßdaten abgleichen.';
          return;
        }
        const result = bridge.transfer(get().preview, mode.value);
        if (result.ok) {
          transferDialog.close();
          renderPreview();
        } else transferError.textContent = result.message;
      }, { id: 'mraConfirmTransfer', class: 'primary' })
    );
    transferDialog.append(modeLabel, transferError, transferActions);
    document.body.append(transferDialog);
    transferDialog.addEventListener('close', () => transferError.textContent = '');

    function commit(mutator, redraw = true) {
      const next = E.sanitize(get());
      mutator(next);
      bridge.setState(E.syncPreview(next));
      if (redraw) render();
      else renderPreview();
    }

    function bulk(region) {
      const scope = Array.isArray(region) ? region : [region];
      const selected = A.selectedVessels(get().regions).filter(v => !region || v.regions.some(id => scope.includes(id)));
      const documented = selected.some(v => ['abnormal', 'unassessable'].includes(E.finding(get(), v.id).status));
      if (documented && !confirm('Dokumentierte Pathologien oder Einschränkungen dieser Auswahl durch Normalbefunde ersetzen?')) return;
      bridge.setState(E.syncPreview(E.markNormal(get(), region)));
      render();
    }

    function renderRegions() {
      regions.replaceChildren();
      for (const r of A.regions) {
        const label = el('label', null, { class: 'mra-chip' });
        const input = el('input', null, { type: 'checkbox', value: r.id, 'data-region': r.id, checked: get().regions.includes(r.id) });
        input.onchange = () => {
          const next = input.checked ? [...get().regions, r.id] : get().regions.filter(id => id !== r.id);
          bridge.setState(E.syncPreview(E.setRegions(get(), next)));
          render();
        };
        label.append(input, document.createTextNode(r.label));
        regions.append(label);
      }
    }

    function lesionEditor(v, f, index) {
      const lesion = f.lesions[index], card = el('div', null, { class: 'mra-lesion', 'data-lesion-index': index });
      const head = el('div', null, { class: 'mra-actions' });
      head.append(el('strong', 'Läsion ' + (index + 1)), button('Läsion entfernen', () => commit(s => s.findings[v.id].lesions.splice(index, 1))));
      card.append(head);
      const change = (key, value, redraw = false) => commit(s => { s.findings[v.id].lesions[index][key] = value; }, redraw);
      card.append(select('Stenosegrad', E.config.stenoses, lesion.stenosis, value => change('stenosis', value), { 'data-field': 'stenosis' }));
      // CT-only fields; shown for MRA only while a value is set, so it can be reviewed and removed.
      const cta = E.sanitize(get()).modality === 'cta';
      if (cta || lesion.plaque) {
        card.append(select('Plaque', E.config.plaques, lesion.plaque, value => commit(s => {
          const l = s.findings[v.id].lesions[index];
          l.plaque = value;
          if (!value) l.plaqueSingle = false;
        }, true), { 'data-field': 'plaque' }));
      }
      if (lesion.plaque) {
        card.append(checkbox('Einzelne Plaque (sonst Plural „Plaques“)', lesion.plaqueSingle, value => change('plaqueSingle', value), { 'data-field': 'plaqueSingle' }));
      }
      if (cta || lesion.calcificationLimited) {
        card.append(checkbox('Stenosegrad durch Verkalkung eingeschränkt (Blooming)', lesion.calcificationLimited, value => change('calcificationLimited', value), { 'data-field': 'calcificationLimited' }));
      }

      const pathologies = el('div', null, { class: 'mra-pathologies' });
      for (const [id, name] of E.config.pathologies) {
        pathologies.append(checkbox(name, lesion.pathologies.includes(id), value => {
          change('pathologies', value ? [...lesion.pathologies, id] : lesion.pathologies.filter(p => p !== id), true);
        }, { 'data-pathology': id }));
      }
      card.append(pathologies);

      const hasExtras = !!(lesion.position || lesion.length || lesion.diameter || lesion.percent || lesion.percentMethod || lesion.extent ||
        lesion.multifocal || lesion.collaterals || lesion.reconstitution || lesion.runoff || lesion.note);
      const extras = el('details', null, { class: 'mra-extras', open: hasExtras });
      extras.append(el('summary', 'Zusatzangaben (optional)'));
      const grid = el('div', null, { class: 'mra-input-grid' });
      grid.append(
        select('Lage', E.config.positions, lesion.position, value => change('position', value), { 'data-field': 'position' }),
        select('Ausdehnung', E.config.extents, lesion.extent, value => change('extent', value), { 'data-field': 'extent' })
      );
      for (const [key, title, max] of [['length', 'Länge (mm)', E.limits.length], ['diameter', 'Maximaler Durchmesser (mm)', E.limits.diameter], ['percent', 'Geschätzte Stenose (%)', E.limits.percent]]) {
        grid.append(textField(title, lesion[key], value => change(key, value), { type: 'number', min: '0.1', max: String(max), step: 'any', 'data-field': key }));
      }
      if (E.percentMethodVessel(v)) {
        grid.append(select('Messmethode (Stenose)', E.config.percentMethods, lesion.percentMethod, value => change('percentMethod', value), { 'data-field': 'percentMethod' }));
      }
      grid.append(select('Distaler Abstrom', E.config.runoffs, lesion.runoff, value => change('runoff', value), { 'data-field': 'runoff' }));
      extras.append(grid);
      for (const [key, title] of [['multifocal', 'Multifokal'], ['collaterals', 'Kollateralisierung'], ['reconstitution', 'Distale Rekonstitution']]) {
        extras.append(checkbox(title, lesion[key], value => change(key, value), { 'data-field': key }));
      }
      extras.append(textField('Zusatzbefund / sonstige Pathologie', lesion.note, value => change('note', value), { 'data-field': 'note', maxlength: '3000' }));
      card.append(extras);
      if (lesion.pathologies.includes('other') && !extras.open) extras.open = true;
      return card;
    }

    function deviceEditor(v, f, index) {
      const device = f.devices[index], card = el('div', null, { class: 'mra-lesion', 'data-device-index': index });
      const name = device.kind === 'stentgraft' ? 'Stentgraft' : 'Stent';
      const head = el('div', null, { class: 'mra-actions' });
      head.append(el('strong', name + ' ' + (index + 1)), button('Entfernen', () => commit(s => s.findings[v.id].devices.splice(index, 1)), { 'data-action': 'remove-device' }));
      card.append(head);
      const change = (key, value, redraw = false) => commit(s => {
        const d = s.findings[v.id].devices[index];
        d[key] = value;
        if (key === 'patency' && value !== 'restenosis') d.grade = ''; // the grade belongs to a restenosis only
      }, redraw);
      const grid = el('div', null, { class: 'mra-input-grid' });
      grid.append(
        select('Art', E.config.devices, device.kind, value => change('kind', value, true), { 'data-field': 'device-kind' }),
        select('Lage', E.config.positions, device.position, value => change('position', value), { 'data-field': 'device-position' }),
        select('Durchgängigkeit', E.config.devicePatency, device.patency, value => change('patency', value, true), { 'data-field': 'device-patency' })
      );
      if (device.patency === 'restenosis') {
        grid.append(select('Restenosegrad', E.config.restenosisGrades, device.grade, value => change('grade', value), { 'data-field': 'device-grade' }));
      }
      card.append(grid, textField('Zusatz (optional)', device.note, value => change('note', value), { 'data-field': 'device-note', maxlength: '3000' }));
      return card;
    }

    function variantEditor(v, f) {
      const box = el('div', null, { class: 'mra-pathologies' });
      for (const [id, name] of E.config.variants) {
        box.append(checkbox(name, f.variants.includes(id), value => commit(s => {
          const list = s.findings[v.id].variants;
          s.findings[v.id].variants = value ? [...list, id] : list.filter(x => x !== id);
        }, false), { 'data-variant': id }));
      }
      return [
        box,
        textField('Beschreibung (bei sonstiger Normvariante erforderlich)', f.variantNote, value => commit(s => s.findings[v.id].variantNote = value, false), { 'data-field': 'variant-note', maxlength: '3000' }),
        textField('Maximaler Durchmesser (mm, optional)', f.diameter || '', value => commit(s => s.findings[v.id].diameter = value, false), { type: 'number', min: '0.1', max: String(E.limits.diameter), step: 'any', 'data-field': 'variant-diameter' })
      ];
    }

    function vesselCell(v) {
      const f = E.finding(get(), v.id), cell = el('div', null, { class: 'mra-vessel mra-status-' + f.status, 'data-vessel': v.id });
      cell.append(el('span', v.sideText || 'Unpaarig', { class: 'mra-side' }));
      const choices = el('div', null, { class: 'mra-status-buttons', role: 'group', 'aria-label': A.label(v) });
      for (const [status, name] of E.config.statuses) {
        choices.append(button(statusSymbols[status], () => {
          opened.add(v.id);
          bridge.setState(E.syncPreview(E.setStatus(get(), v.id, status)));
          render();
        }, { 'data-status': status, title: name, 'aria-label': A.label(v) + ': ' + name, 'aria-pressed': String(f.status === status) }));
      }
      cell.append(choices);
      if (f.status !== 'pending') {
        cell.append(button('Zurücksetzen', () => {
          bridge.setState(E.syncPreview(E.resetVessel(get(), v.id)));
          render();
        }, { class: 'mra-small', 'data-action': 'reset-vessel' }));
      }
      if (f.status === 'unassessable') {
        cell.append(textField('Grund / Einschränkung', f.note, value => commit(s => s.findings[v.id].note = value, false), { 'data-field': 'reason', maxlength: '3000' }));
      }
      if (f.status === 'variant') cell.append(...variantEditor(v, f));
      if (['normal', 'abnormal'].includes(f.status)) {
        const extra = el('details');
        extra.append(
          el('summary', 'Maße / Abstrom (optional)'),
          textField('Maximaler Durchmesser (mm)', f.diameter || '', value => commit(s => s.findings[v.id].diameter = value, false), { type: 'number', min: '0.1', max: String(E.limits.diameter), step: 'any', 'data-field': 'normal-diameter' }),
          select('Distaler Abstrom', E.config.runoffs, f.runoff || '', value => commit(s => s.findings[v.id].runoff = value, false), { 'data-field': 'normal-runoff' })
        );
        cell.append(extra);
      }
      if (f.status === 'abnormal') {
        const details = el('details', null, { open: opened.has(v.id) });
        details.append(el('summary', 'Pathologie / Läsionen (' + f.lesions.length + ')'));
        details.ontoggle = () => { details.open ? opened.add(v.id) : opened.delete(v.id); };
        f.lesions.forEach((_, i) => details.append(lesionEditor(v, f, i)));
        details.append(button('+ Weitere Läsion', () => commit(s => {
          if (s.findings[v.id].lesions.length < 30) s.findings[v.id].lesions.push(E.newLesion());
        }), { 'data-action': 'add-lesion' }));
        cell.append(details);
        const stents = el('details', null, { open: f.devices.length > 0, 'data-section': 'devices' });
        stents.append(el('summary', 'Stent / Stentgraft (' + f.devices.length + ')'));
        f.devices.forEach((_, i) => stents.append(deviceEditor(v, f, i)));
        stents.append(button('+ Stent / Stentgraft', () => commit(s => {
          if (s.findings[v.id].devices.length < E.limits.devices) s.findings[v.id].devices.push(E.newDevice());
        }), { 'data-action': 'add-device' }));
        cell.append(stents);
      }
      return cell;
    }

    function renderVessels() {
      matrix.replaceChildren();
      if (!get().regions.length) {
        matrix.append(el('p', 'Noch keine Region ausgewählt.', { class: 'hint' }));
        return;
      }
      for (const group of A.groups(get().regions)) {
        const block = el('section', null, { class: 'mra-region', 'data-region-group': group.region.id });
        const heading = el('div', null, { class: 'mra-region-heading' });
        heading.append(el('h3', group.region.label), button('Region unauffällig', () => bulk(group.region.scope), { 'data-normal-region': group.region.id }));
        block.append(heading);
        const rows = new Map();
        group.vessels.forEach(v => {
          if (query && !A.label(v).toLocaleLowerCase('de').includes(query)) return;
          if (!rows.has(v.baseId)) rows.set(v.baseId, []);
          rows.get(v.baseId).push(v);
        });
        if (!rows.size) block.append(el('p', 'Keine weiteren passenden Gefäße. Gemeinsam zugeordnete Gefäße stehen bereits in einer vorherigen Region.', { class: 'hint' }));
        for (const vessels of rows.values()) {
          const row = el('div', null, { class: 'mra-row' });
          row.append(el('div', vessels[0].name + (vessels[0].optional ? ' · optional / sofern erfasst' : ''), { class: 'mra-vessel-name' }));
          const sides = el('div', null, { class: 'mra-sides' });
          vessels.forEach(v => sides.append(vesselCell(v)));
          row.append(sides);
          block.append(row);
        }
        matrix.append(block);
      }
    }

    function bypassEditor(b, index, selected) {
      const card = el('div', null, { class: 'mra-lesion', 'data-bypass-index': index });
      const head = el('div', null, { class: 'mra-actions' });
      head.append(el('strong', 'Bypass ' + (index + 1)), button('Entfernen', () => commit(s => s.bypasses.splice(index, 1)), { 'data-action': 'remove-bypass' }));
      card.append(head);
      const change = (key, value, redraw = false) => commit(s => {
        s.bypasses[index][key] = value;
        if (key === 'patency' && value !== 'stenosis') Object.assign(s.bypasses[index], { grade: '', site: '' });
      }, redraw);
      // Endpoints from the selected regions; a stored endpoint outside them stays visible.
      const endpoints = value => {
        const items = [['', 'Bitte wählen'], ...selected.map(v => [v.id, A.label(v)])];
        if (value && !selected.some(v => v.id === value)) items.push([value, A.label(A.byId[value]) + ' (Region nicht ausgewählt)']);
        return items;
      };
      const grid = el('div', null, { class: 'mra-input-grid' });
      grid.append(
        select('Von', endpoints(b.from), b.from, value => change('from', value, true), { 'data-field': 'bypass-from' }),
        select('Nach', endpoints(b.to), b.to, value => change('to', value, true), { 'data-field': 'bypass-to' }),
        select('Material', E.config.bypassMaterials, b.material, value => change('material', value), { 'data-field': 'bypass-material' }),
        select('Durchgängigkeit', E.config.bypassPatency, b.patency, value => change('patency', value, true), { 'data-field': 'bypass-patency' })
      );
      if (b.patency === 'stenosis') {
        grid.append(
          select('Stenosegrad', E.config.restenosisGrades, b.grade, value => change('grade', value), { 'data-field': 'bypass-grade' }),
          select('Lokalisation', E.config.bypassSites, b.site, value => change('site', value), { 'data-field': 'bypass-site' })
        );
      }
      card.append(grid, textField('Zusatz (optional)', b.note, value => change('note', value), { 'data-field': 'bypass-note', maxlength: '3000' }));
      const hidden = b.from && b.to && ![b.from, b.to].every(id => selected.some(v => v.id === id));
      if (hidden) card.append(el('p', 'Nicht im Befundtext, solange die Region eines Endpunkts nicht ausgewählt ist.', { class: 'hint' }));
      return card;
    }

    function renderBypasses() {
      bypassSection.replaceChildren();
      const state = E.sanitize(get()), selected = A.selectedVessels(state.regions);
      const heading = el('div', null, { class: 'mra-region-heading' });
      heading.append(el('h3', 'Bypässe (' + state.bypasses.length + ')'), button('+ Bypass', () => commit(s => {
        if (s.bypasses.length < E.limits.bypasses) s.bypasses.push(E.newBypass());
      }), { 'data-action': 'add-bypass', disabled: !selected.length || state.bypasses.length >= E.limits.bypasses }));
      bypassSection.append(heading);
      state.bypasses.forEach((b, i) => bypassSection.append(bypassEditor(b, i, selected)));
    }

    // Endografts belong to the thoracic or abdominal aorta region (E.config.endografts).
    const endograftRegions = [...new Set(E.config.endografts.map(x => x[2]))];

    // Thoracoabdominal repair: Crawford extent, visceral reconstruction and reconstructed branches.
    function thoracoabdominalFields(e, index, change) {
      const grid = el('div', null, { class: 'mra-input-grid' });
      grid.append(
        select('Ausdehnung nach Crawford', E.config.crawford.map(([id, label]) => [id, label]), e.crawford, value => change('crawford', value, true), { 'data-field': 'endograft-crawford' }),
        select('Viszeralrekonstruktion', E.config.visceralRepairs, e.visceral, value => change('visceral', value, true), { 'data-field': 'endograft-visceral' })
      );
      if (e.visceral === 'patch') {
        grid.append(select('Viszeralpatch', E.config.patchAneurysm, e.patchAneurysm, value => change('patchAneurysm', value, true), { 'data-field': 'endograft-patch' }));
        if (e.patchAneurysm === 'present') {
          grid.append(textField('Maximaler Durchmesser des Patchaneurysmas (mm, optional)', e.patchDiameter, value => change('patchDiameter', value), { type: 'number', min: '0.1', max: String(E.limits.diameter), step: 'any', 'data-field': 'endograft-patch-diameter' }));
        }
      }
      const selected = A.selectedVessels(E.sanitize(get()).regions);
      const candidates = E.config.reconstructedBranches.filter(id => selected.some(v => v.id === id));
      const branches = el('details', null, { open: e.branches.length > 0, 'data-section': 'reconstructed-branches' });
      branches.append(el('summary', 'Rekonstruierte Gefäßabgänge (' + e.branches.length + ')'));
      e.branches.forEach((b, j) => {
        const row = el('div', null, { class: 'mra-input-grid', 'data-branch-index': j });
        const set = (key, value) => commit(s => { s.endografts[index].branches[j][key] = value; }, false);
        const vessels = [['', 'Bitte wählen'], ...candidates.map(id => [id, A.label(A.byId[id])])];
        if (b.vessel && !candidates.includes(b.vessel)) vessels.push([b.vessel, A.label(A.byId[b.vessel]) + ' (Region nicht ausgewählt)']);
        row.append(
          select('Gefäßabgang', vessels, b.vessel, value => set('vessel', value), { 'data-field': 'branch-vessel' }),
          select('Durchgängigkeit', E.config.bypassPatency, b.patency, value => set('patency', value), { 'data-field': 'branch-patency' }),
          button('Abgang entfernen', () => commit(s => s.endografts[index].branches.splice(j, 1)), { class: 'mra-small', 'data-action': 'remove-branch' })
        );
        branches.append(row);
      });
      branches.append(button('+ Gefäßabgang', () => commit(s => {
        if (s.endografts[index].branches.length < E.limits.branches) s.endografts[index].branches.push({ vessel: '', patency: '' });
      }), { 'data-action': 'add-branch', disabled: !candidates.length || e.branches.length >= E.limits.branches }));
      return [grid, branches];
    }

    function endograftEditor(e, index, regionIds) {
      const card = el('div', null, { class: 'mra-lesion', 'data-endograft-index': index });
      const head = el('div', null, { class: 'mra-actions' });
      head.append(el('strong', 'Aortenprothese ' + (index + 1)), button('Entfernen', () => commit(s => s.endografts.splice(index, 1)), { 'data-action': 'remove-endograft' }));
      card.append(head);
      const change = (key, value, redraw = false) => commit(s => {
        s.endografts[index][key] = value;
        if (key === 'patency' && value !== 'stenosis') s.endografts[index].grade = ''; // the grade belongs to a stenosis only
      }, redraw);
      card.append(select('Art', E.config.endografts.map(([id, label]) => [id, label]), e.type, value => change('type', value, true), { 'data-field': 'endograft-type' }));
      // Shown with any region of the covered segments (E.endograftRegions).
      const covered = E.endograftRegions(e), shown = covered.some(r => regionIds.includes(r));
      const hiddenHint = () => el('p', 'Nicht im Befundtext, solange die Region „' + covered.map(r => A.regions.find(x => x.id === r).label).join('“ bzw. „') + '“ nicht ausgewählt ist.', { class: 'hint' });
      // Surgical part (open and hybrid): patency, anastomoses and perigraft findings. Values of the
      // other kind stay stored.
      const kind = E.config.endografts.find(x => x[0] === e.type)[4];
      if (kind === 'hybrid') {
        const hybrid = el('div', null, { class: 'mra-input-grid' });
        hybrid.append(
          select('Distale Landezone', [['', 'Nicht angegeben'], ...E.config.aorticZones.filter(z => E.config.fetLandingZones.includes(z[0])).map(([id, label]) => [id, label])], e.landing, value => change('landing', value), { 'data-field': 'endograft-landing' }),
          select('dSINE', E.config.dsine, e.dsine, value => change('dsine', value), { 'data-field': 'endograft-dsine' }),
          select('Falsches Lumen auf Höhe des Stentgrafts', E.config.falseLumens, e.falseLumen, value => change('falseLumen', value), { 'data-field': 'endograft-false-lumen' })
        );
        card.append(hybrid);
      }
      if (kind !== 'endo') {
        const grid = el('div', null, { class: 'mra-input-grid' });
        grid.append(select('Durchgängigkeit', E.config.bypassPatency, e.patency, value => change('patency', value, true), { 'data-field': 'endograft-patency' }));
        if (e.patency === 'stenosis') grid.append(select('Stenosegrad', E.config.restenosisGrades, e.grade, value => change('grade', value), { 'data-field': 'endograft-grade' }));
        grid.append(
          select('Anastomosen', E.config.anastomoses, e.anastomosis, value => change('anastomosis', value, true), { 'data-field': 'endograft-anastomosis' }),
          select('Periprothetisch', E.config.perigraft, e.perigraft, value => change('perigraft', value, true), { 'data-field': 'endograft-perigraft' })
        );
        if (e.type === 'bifurcated' && ['distal', 'both'].includes(e.anastomosis)) {
          grid.append(select('Seite der distalen Anastomose', E.config.anastomosisSides, e.anastomosisSide, value => change('anastomosisSide', value), { 'data-field': 'endograft-anastomosis-side' }));
        }
        if (['fluid', 'gas', 'fluid-gas'].includes(e.perigraft)) {
          grid.append(
            select('Kontrastmittelanreicherung', E.config.perigraftEnhancement, e.perigraftEnhancement, value => change('perigraftEnhancement', value), { 'data-field': 'endograft-perigraft-enhancement' }),
            select('Verlauf (periprothetisch)', E.config.perigraftCourse, e.perigraftCourse, value => change('perigraftCourse', value), { 'data-field': 'endograft-perigraft-course' })
          );
        }
        if (['proximal', 'distal', 'both'].includes(e.anastomosis)) {
          grid.append(textField('Maximaler Durchmesser des Anastomosenaneurysmas (mm, optional)', e.anastomosisDiameter, value => change('anastomosisDiameter', value), { type: 'number', min: '0.1', max: String(E.limits.diameter), step: 'any', 'data-field': 'endograft-anastomosis-diameter' }));
        }
        card.append(grid);
        if (e.type === 'taaa') card.append(...thoracoabdominalFields(e, index, change));
        if (kind === 'open') {
          card.append(textField('Zusatz (optional)', e.note, value => change('note', value), { 'data-field': 'endograft-note', maxlength: '3000' }));
          if (!shown) card.append(hiddenHint());
          return card;
        }
      }
      const leaks = el('div', null, { class: 'mra-pathologies', role: 'group', 'aria-label': 'Endoleak' });
      for (const [id, name] of E.config.endoleaks) {
        leaks.append(checkbox(name, e.endoleaks.includes(id), value => commit(s => {
          const list = s.endografts[index].endoleaks;
          s.endografts[index].endoleaks = value ? [...list, id] : list.filter(x => x !== id);
        }, false), { 'data-endoleak': id }));
      }
      card.append(
        el('strong', 'Endoleak'),
        leaks,
        textField('Maximaler Durchmesser des Aneurysmasacks (mm, optional)', e.sac, value => change('sac', value), { type: 'number', min: '0.1', max: String(E.limits.diameter), step: 'any', 'data-field': 'endograft-sac' })
      );
      const course = el('div', null, { class: 'mra-input-grid' });
      course.append(
        textField('Kleinster Vorwert nach Implantation (Nadir, mm, optional)', e.sacPrior, value => change('sacPrior', value), { type: 'number', min: '0.1', max: String(E.limits.diameter), step: 'any', 'data-field': 'endograft-sac-prior' }),
        select('Verlauf des Aneurysmasacks', E.config.sacTrends, e.sacTrend, value => change('sacTrend', value), { 'data-field': 'endograft-sac-trend' })
      );
      card.append(course, textField('Zusatz (optional)', e.note, value => change('note', value), { 'data-field': 'endograft-note', maxlength: '3000' }));
      card.append(
        el('p', '', { class: 'hint', 'data-field': 'endograft-sac-change', hidden: '' }),
        el('p', '', { class: 'hint', 'data-field': 'endograft-link', hidden: '' })
      ); // both filled by renderPreview
      if (!shown) card.append(hiddenHint());
      return card;
    }

    function renderEndografts() {
      endograftSection.replaceChildren();
      const state = E.sanitize(get());
      const available = state.regions.some(id => endograftRegions.includes(id));
      const heading = el('div', null, { class: 'mra-region-heading' });
      heading.append(el('h3', 'Aortenprothesen (' + state.endografts.length + ')'), button('+ Aortenprothese', () => commit(s => {
        if (s.endografts.length < E.limits.endografts) s.endografts.push({ ...E.newEndograft(), type: s.regions.includes('abdomen') ? 'evar' : 'tevar' });
      }), { 'data-action': 'add-endograft', disabled: !available || state.endografts.length >= E.limits.endografts }));
      endograftSection.append(heading);
      if (!available && !state.endografts.length) endograftSection.append(el('p', 'Verfügbar mit der Region „Thorakale Aorta“ oder „Abdominelle Aorta“.', { class: 'hint' }));
      state.endografts.forEach((e, i) => endograftSection.append(endograftEditor(e, i, state.regions)));
    }

    // Acute aortic syndromes span SVS/STS zones (E.config.aorticZones) from the thorax to the pelvis.
    const syndromeRegions = ['thorax', 'abdomen'];

    function branchEditor(x, index, j, selected) {
      const b = x.branches[j], row = el('div', null, { class: 'mra-input-grid', 'data-branch-index': j });
      const change = (key, value) => commit(s => { s.aorticSyndromes[index].branches[j][key] = value; }, false);
      const vessels = [['', 'Bitte wählen'], ...E.config.dissectionBranches.filter(id => selected.some(v => v.id === id)).map(id => [id, A.label(A.byId[id])])];
      if (b.vessel && !vessels.some(v => v[0] === b.vessel)) vessels.push([b.vessel, A.label(A.byId[b.vessel]) + ' (Region nicht ausgewählt)']);
      row.append(
        select('Gefäßabgang', vessels, b.vessel, value => change('vessel', value), { 'data-field': 'branch-vessel' }),
        select('Versorgung', E.config.branchSupply, b.supply, value => change('supply', value), { 'data-field': 'branch-supply' }),
        button('Abgang entfernen', () => commit(s => s.aorticSyndromes[index].branches.splice(j, 1)), { class: 'mra-small', 'data-action': 'remove-branch' })
      );
      return row;
    }

    function syndromeEditor(x, index, state, selected) {
      const card = el('div', null, { class: 'mra-lesion', 'data-syndrome-index': index });
      const head = el('div', null, { class: 'mra-actions' });
      head.append(el('strong', 'Aortensyndrom ' + (index + 1)), button('Entfernen', () => commit(s => s.aorticSyndromes.splice(index, 1)), { 'data-action': 'remove-aortic-syndrome' }));
      card.append(head);
      // Type-specific values stay stored when the type changes; the engine ignores them.
      const change = (key, value, redraw = false) => commit(s => { s.aorticSyndromes[index][key] = value; }, redraw);
      // Editing the extent or entry replaces a legacy description from an older draft.
      const zoneChange = (key, value) => commit(s => Object.assign(s.aorticSyndromes[index], { [key]: value, legacy: '' }));
      const zones = E.config.aorticZones.map(([id, label]) => [id, label]);
      const pau = x.type === 'pau';
      const grid = el('div', null, { class: 'mra-input-grid' });
      grid.append(
        select('Art', E.config.aorticSyndromes, x.type, value => change('type', value, true), { 'data-field': 'syndrome-type' }),
        select(pau ? 'Lokalisation' : 'Von (proximale Zone)', [['', 'Bitte wählen'], ...zones.slice(0, 10)], x.proximal, value => zoneChange('proximal', value), { 'data-field': 'syndrome-proximal' })
      );
      if (!pau) {
        grid.append(select('Bis (distale Zone)', [['', 'Bitte wählen'], ...zones], x.distal, value => zoneChange('distal', value), { 'data-field': 'syndrome-distal' }));
        if (Number(x.distal) >= 10) grid.append(select('Seite (Beckenarterie)', E.config.zoneSides, x.distalSide, value => change('distalSide', value, true), { 'data-field': 'syndrome-side' }));
      }
      if (x.type === 'dissection') {
        grid.append(
          select('Entry', [E.config.entries[0], ...zones, E.config.entries[1]], x.entry, value => zoneChange('entry', value), { 'data-field': 'syndrome-entry' }),
          select('Falsches Lumen', E.config.falseLumens, x.falseLumen, value => change('falseLumen', value), { 'data-field': 'syndrome-false-lumen' })
        );
      }
      const measure = (title, key, max) => textField(title, x[key], value => change(key, value), { type: 'number', min: '0.1', max: String(max), step: 'any', 'data-field': 'syndrome-' + key });
      grid.append(measure('Maximaler Aortendurchmesser (mm, optional)', 'diameter', E.limits.diameter));
      if (x.type === 'imh') grid.append(measure('Maximale Wanddicke (mm, optional)', 'thickness', E.limits.wall));
      if (pau) grid.append(measure('Ulkustiefe (mm, optional)', 'depth', E.limits.wall));
      card.append(grid);
      if (!pau && x.proximal === '0') card.append(checkbox('Aortenwurzel beteiligt', x.root, value => change('root', value, true), { 'data-field': 'syndrome-root' }));
      if (x.legacy) card.append(el('p', x.legacy + ' – bitte als Zonen angeben.', { class: 'hint', 'data-field': 'syndrome-legacy' }));
      if (!pau && E.aorticSyndromeZones(x).length) {
        const c = E.aorticSyndromeClassification(x, state);
        const parts = [['Stanford', c.stanford], ['SVS/STS', c.svsSts], ['TEM', c.tem]].filter(y => y[1]).map(y => y[0] + ' ' + y[1]);
        card.append(el('p', parts.length
          ? 'Klassifikation (aus Zonen und Entry): ' + parts.join(' · ')
          : 'Keine Klassifikation: Dafür muss die Aorta ascendens beteiligt oder ausdrücklich beurteilt und frei von einer Dissektion sein.', { class: 'hint', 'data-field': 'syndrome-classification' }));
      }
      if (x.type === 'dissection') {
        const candidates = E.config.dissectionBranches.filter(id => selected.some(v => v.id === id));
        const branches = el('details', null, { open: x.branches.length > 0, 'data-section': 'branches' });
        branches.append(el('summary', 'Gefäßabgänge (' + x.branches.length + ')'));
        x.branches.forEach((_, j) => branches.append(branchEditor(x, index, j, selected)));
        branches.append(button('+ Gefäßabgang', () => commit(s => {
          if (s.aorticSyndromes[index].branches.length < E.limits.branches) s.aorticSyndromes[index].branches.push({ vessel: '', supply: '' });
        }), { 'data-action': 'add-branch', disabled: !candidates.length || x.branches.length >= E.limits.branches }));
        card.append(branches);
      }
      card.append(textField('Zusatz (optional)', x.note, value => change('note', value), { 'data-field': 'syndrome-note', maxlength: '3000' }));
      const regions = E.aorticSyndromeRegions(x);
      if (regions.length && !regions.some(r => state.regions.includes(r))) {
        card.append(el('p', 'Nicht im Befundtext, solange keine Region der Ausdehnung ausgewählt ist.', { class: 'hint' }));
      }
      return card;
    }

    function renderAorticSyndromes() {
      syndromeSection.replaceChildren();
      const state = E.sanitize(get()), selected = A.selectedVessels(state.regions);
      const available = state.regions.some(id => syndromeRegions.includes(id));
      const heading = el('div', null, { class: 'mra-region-heading' });
      heading.append(el('h3', 'Akutes Aortensyndrom (' + state.aorticSyndromes.length + ')'), button('+ Aortensyndrom', () => commit(s => {
        if (s.aorticSyndromes.length < E.limits.aorticSyndromes) s.aorticSyndromes.push(E.newAorticSyndrome());
      }), { 'data-action': 'add-aortic-syndrome', disabled: !available || state.aorticSyndromes.length >= E.limits.aorticSyndromes }));
      syndromeSection.append(heading);
      if (!available && !state.aorticSyndromes.length) syndromeSection.append(el('p', 'Dissektion, intramurales Hämatom und penetrierendes Ulkus; verfügbar mit der Region „Thorakale Aorta“ oder „Abdominelle Aorta“.', { class: 'hint' }));
      state.aorticSyndromes.forEach((x, i) => syndromeSection.append(syndromeEditor(x, i, state, selected)));
    }

    // Lesion and measurement edits do not redraw the editors, so these hints follow every change here.
    function renderEndograftLinks() {
      const links = E.endograftLinks(get());
      endograftSection.querySelectorAll('[data-endograft-index]').forEach(card => {
        const index = Number(card.dataset.endograftIndex), change = E.endograftSacChange(get(), index);
        const delta = card.querySelector('[data-field=endograft-sac-change]');
        if (delta) {
          delta.hidden = change === null;
          delta.textContent = change === null ? '' : 'Differenz zum kleinsten Vorwert: ' + (change > 0 ? '+' : '') + String(change).replace('.', ',') +
            ' mm (relevante Änderung ab ' + E.limits.sacChange + ' mm nach SVS/ESVS).';
        }
        const hint = card.querySelector('[data-field=endograft-link]'), link = links.get(index);
        if (!hint) return;
        hint.hidden = !link;
        hint.textContent = link ? 'Verknüpft mit dem Aneurysma ' + A.genitive(link.vessel) + ': Es wird im Satz der Prothese genannt; sein Durchmesser gilt als Aneurysmasack.' : '';
      });
    }

    function renderPreview() {
      renderEndograftLinks();
      latest = E.generate(get());
      stats.textContent = latest.assessed + ' von ' + latest.total + ' Gefäßabschnitten beurteilt · ' + latest.pending + ' noch offen';
      warning.textContent = latest.issues.join(' ');
      warning.hidden = !latest.issues.length;
      diameterNotice.textContent = latest.notices.length
        ? latest.notices.join(' ') + (latest.notices.some(n => /\((?:ESC|ESVS) 2024\)/.test(n)) ? ' Bitte Status prüfen. Geschlecht und Körpergröße sind nicht berücksichtigt.' : '') + ' Hinweise sperren die Übernahme nicht.'
        : '';
      diameterNotice.hidden = !latest.notices.length;
      pending.textContent = get().preview.pending
        ? 'Die Gefäßbefunde haben sich geändert. Ihre manuell bearbeitete Vorschau bleibt erhalten. Bitte vor der Übernahme neu generieren und abgleichen.'
        : '';
      pending.hidden = !get().preview.pending;
      bText.value = get().preview.befund;
      jText.value = get().preview.beurteilung;
      document.getElementById('mraTransfer').disabled = !!latest.issues.length || !!get().preview.pending || (!bText.value.trim() && !jText.value.trim());
      document.getElementById('mraAllNormal').disabled = !get().regions.length;
    }

    function render() {
      summary.textContent = E.modalityLabel(get()) + ' · strukturierter Befund';
      modality.querySelector('select').value = E.sanitize(get()).modality;
      layout.querySelector('select').value = E.sanitize(get()).layout;
      renderRegions();
      renderVessels();
      renderAorticSyndromes();
      renderBypasses();
      renderEndografts();
      renderPreview();
    }

    render();
    return { render, renderPreview, panel };
  }

  root.MRAModule = { mount };
})(globalThis);
