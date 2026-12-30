(() => {
  'use strict';
  const { createDuel, transition, validScore, versionsFor } = window.VenzaDuel;
  const q = selector => document.querySelector(selector);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const money = cents => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  let duel = createDuel(), page = 'home', counter = 1, proof = null, proofUrl = '', confrontation = null;
  const titles = {
    rules: 'Marcar confronto', values: 'Marcar confronto', confirmation: 'Confirme seu confronto',
    room: 'Sala da partida', result: 'Informar resultado', review: 'Aguardando adversário',
    dispute: 'Resultado em análise', completed: 'Confronto concluído', expired: 'Proposta expirada'
  };
  const drawLabel = () => duel.draw === 'me' ? 'Empate conta como sua vitória.' :
    duel.draw === 'rival' ? 'Empate conta como vitória do adversário.' : 'Empate sem vencedor.';
  const scoreLabel = score => `${score.me} × ${score.rival}`;
  q('#values-form').insertAdjacentHTML('afterend', `
    <section class="form-panel" id="confirmation-form" hidden aria-labelledby="confirm-title">
      <h2 id="confirm-title" tabindex="-1">Tudo certo para entrar em campo?</h2>
      <p class="intro">Os dois aceitaram a regra de empate e o valor. Revise o acordo antes de abrir a sala.</p>
      <dl class="agreement-list"><div><dt>Jogo / versão</dt><dd id="confirm-game"></dd></div><div><dt>Regra de empate</dt><dd id="confirm-draw"></dd></div><div><dt>Por jogador</dt><dd id="confirm-value"></dd></div><div><dt>Pote demonstrativo</dt><dd id="confirm-pot"></dd></div><div><dt>Tarifa nesta prévia</dt><dd>R$ 0,00 · isenção simulada</dd></div></dl>
      <p class="flow-note">Nenhum valor será cobrado ou reservado. Este acordo vale apenas para a demonstração.</p>
      <label class="check"><input type="checkbox" id="confirm-consent">Revisei o jogo, a regra de empate e os valores simulados.</label>
      <div class="flow-actions"><button class="button" id="edit-agreement">Ajustar acordo</button><button class="button primary" id="confirm-duel" disabled>Confirmar confronto e abrir sala</button></div>
    </section>
    <section class="form-panel" id="room-form" hidden aria-labelledby="room-title">
      <div class="flow-banner"><span id="room-code"></span><span class="status-label" id="room-status">Aguardando jogadores</span></div>
      <h2 id="room-title" tabindex="-1">Encontre seu adversário no jogo</h2><p class="intro">A partida acontece fora da Venza. Aqui vocês acompanham o acordo e informam o resultado.</p>
      <div class="flow-duel"><div class="flow-player"><div class="avatar" aria-hidden="true">MT</div>Você<small id="own-ready-status">Ainda não está pronto</small></div><b>VS</b><div class="flow-player"><div class="avatar" aria-hidden="true">J2</div><span id="room-opponent-name">Adversário</span><small id="rival-ready-status">Ainda não está pronto</small></div></div>
      <ol class="room-instructions"><li id="room-game-instruction"></li><li>Confira o acordo e combine a conexão com o adversário. Oponente desta prévia: <strong id="room-opponent-id">jogador2_demo</strong>, uma identificação fictícia.</li><li>Ao terminar, guarde uma imagem do placar para informar o resultado.</li></ol>
      <div class="flow-actions"><button class="button" id="ready-me">Estou pronto</button><button class="button primary" id="finish-play" disabled>Simular partida encerrada</button></div>
      <div class="simulation"><h3>Controle da demonstração</h3><p>O outro participante é fictício. Use este controle para seguir pela jornada.</p><div class="actions"><button class="button" id="ready-rival">Simular adversário pronto</button></div></div>
    </section>
    <section class="form-panel" id="result-form" hidden aria-labelledby="result-title">
      <h2 id="result-title" tabindex="-1">Como terminou a partida?</h2><p class="intro">Informe o placar pelo seu ponto de vista. O adversário também precisa informar o resultado.</p>
      <div class="flow-score"><label class="field">Seus gols<input id="own-goals" type="number" min="0" max="99" step="1" inputmode="numeric" value="2"></label><b aria-hidden="true">×</b><label class="field">Gols do adversário<input id="rival-goals" type="number" min="0" max="99" step="1" inputmode="numeric" value="1"></label></div>
      <label class="field file-field">Comprovante do resultado<input id="proof-file" type="file" accept="image/png,image/jpeg,image/webp" aria-describedby="proof-help"></label><p class="platform-note" id="proof-help">PNG, JPG ou WebP, até 8 MB. A imagem fica apenas nesta aba e não é enviada a um servidor.</p>
      <div class="proof-tools"><button class="button" id="use-example">Usar comprovante de demonstração</button><button class="button" id="clear-proof" hidden>Remover comprovante</button></div>
      <figure class="proof-preview" id="proof-preview" hidden><img id="proof-image" alt="Comprovante selecionado nesta aba" hidden><div class="sample-proof" id="proof-example" hidden><small>DEMONSTRAÇÃO · SEM PARTIDA REAL</small><strong id="proof-example-score">2 × 1</strong><p>Você / Jogador 2</p></div><figcaption id="proof-name"></figcaption></figure>
      <p class="flow-error" id="report-error" role="status">Anexe uma imagem ou use o comprovante de demonstração para continuar.</p><div class="flow-actions"><button class="button primary" id="submit-result" disabled>Enviar resultado demonstrativo</button></div>
    </section>
    <section class="form-panel" id="review-form" hidden aria-labelledby="review-title">
      <h2 id="review-title" tabindex="-1">Seu resultado foi registrado</h2><p class="intro">A conclusão depende do placar informado pelo adversário. Nenhum resultado é validado apenas pelo seu envio.</p>
      <div class="flow-grid"><div class="report-card"><small>SEU PLACAR · VOCÊ × ADVERSÁRIO</small><strong id="review-score"></strong><p id="review-proof"></p></div><div class="report-card"><small>PLACAR DO ADVERSÁRIO</small><strong>—</strong><p>Aguardando o participante simulado.</p></div></div>
      <div class="simulation"><h3>Teste os dois caminhos</h3><p>Faça o adversário concordar com o placar ou informar um resultado diferente.</p><div class="actions"><button class="button primary" id="rival-agrees">Simular placar igual</button><button class="button" id="rival-disagrees">Simular divergência</button></div></div>
    </section>
    <section class="form-panel" id="dispute-form" hidden aria-labelledby="dispute-title">
      <div class="flow-banner"><span>Placares divergentes</span><span class="status-label">Conclusão suspensa</span></div><h2 id="dispute-title" tabindex="-1">Precisamos revisar o resultado</h2><p class="intro">Os placares abaixo usam a mesma ordem: você × adversário. A disputa permanece aberta até uma decisão.</p>
      <div class="flow-grid"><div class="report-card"><small>VOCÊ INFORMOU</small><strong id="dispute-own-score"></strong><p id="dispute-own-proof"></p></div><div class="report-card"><small>O ADVERSÁRIO INFORMOU</small><strong id="dispute-rival-score"></strong><p>Comprovante do adversário simulado</p></div></div>
      <div class="dispute-form"><label class="field">Seu relato (de 10 a 500 caracteres)<textarea id="dispute-note" minlength="10" maxlength="500" placeholder="Explique o que aconteceu e o que aparece no comprovante."></textarea></label><button class="button" id="send-note" disabled>Enviar relato demonstrativo</button><p class="feedback" id="note-status" role="status"></p></div>
      <div class="simulation admin-simulation"><h3>Simulação da análise administrativa</h3><p>Este painel serve para revisar a experiência. A decisão abaixo não é uma análise real dos comprovantes.</p><label class="field">Decisão<select id="admin-choice"><option value="">Selecione a decisão simulada</option><option value="own">Confirmar o seu placar</option><option value="rival">Confirmar o placar do adversário</option><option value="cancel">Anular o confronto</option></select></label><label class="field">Justificativa (de 10 a 500 caracteres)<textarea id="admin-reason" minlength="10" maxlength="500" placeholder="Registre a justificativa da decisão demonstrativa."></textarea></label><button class="button primary" id="resolve-dispute" disabled>Simular decisão da administração</button></div>
    </section>
    <section class="form-panel" id="completed-form" hidden aria-labelledby="completed-title">
      <div class="outcome-header"><div class="eyebrow">Resultado de demonstração</div><h2 id="completed-title" tabindex="-1">Confronto concluído</h2><strong id="completed-score"></strong><p id="completed-method"></p></div>
      <div class="settlement-row"><span>Valor por jogador</span><b id="completed-stake"></b></div><div class="settlement-row"><span>Pote demonstrativo</span><b id="completed-pot"></b></div><div class="settlement-row"><span>Tarifa nesta prévia</span><b>R$ 0,00</b></div><div class="settlement-row"><span id="completed-me-label">Destino simulado · você</span><b id="completed-me"></b></div><div class="settlement-row"><span id="completed-rival-label">Destino simulado · adversário</span><b id="completed-rival"></b></div>
      <p class="resolution-reason" id="completed-reason" hidden></p><p class="flow-note">Valores ilustrativos, sem saldo disponível para saque. A conclusão é registrada uma única vez nesta demonstração.</p><div class="flow-actions"><button class="button" data-page="home">Voltar à central de jogos</button><button class="button primary" id="new-duel">Preparar outro confronto</button></div>
    </section>
    <section class="form-panel" id="expired-form" hidden aria-labelledby="expired-title"><div class="eyebrow">Proposta encerrada</div><h2 id="expired-title" tabindex="-1">O prazo de aceite expirou</h2><p class="intro">O adversário simulado não aceitou a tempo. Nenhuma partida foi confirmada e nenhum valor foi reservado.</p><div class="flow-actions"><button class="button" data-page="home">Voltar à central de jogos</button><button class="button primary" id="retry-duel">Preparar nova proposta</button></div></section>
    <details class="history" id="submitted-proof" hidden><summary>Ver seu comprovante registrado nesta aba</summary><figure class="proof-preview"><img id="submitted-proof-image" alt="Comprovante local informado para este confronto" hidden><div class="sample-proof" id="submitted-proof-example" hidden><small>DEMONSTRAÇÃO · SEM PARTIDA REAL</small><strong id="submitted-proof-score"></strong><p>Você / Jogador 2</p></div><figcaption id="submitted-proof-name"></figcaption></figure></details>
    <details class="history" id="duel-history" hidden><summary>Histórico desta demonstração</summary><ol id="history-list"></ol></details><p id="flow-live" class="helper" role="status" aria-live="polite"></p>
  `);
  q('#simulate-rule').insertAdjacentHTML('beforeend', '<button class="button" id="expire-rule">Simular expiração</button>');
  q('#value-feedback').insertAdjacentHTML('afterend', '<div class="preview-actions value-feedback-row" id="value-simulation" hidden><span>O adversário simulado recebeu sua proposta.</span><button class="button" id="accept-value">Simular aceite do valor</button><button class="button" id="expire-value">Simular expiração</button></div>');
  q('#activity-status').insertAdjacentHTML('afterend', '<button class="button resume-button" id="resume-duel" hidden>Retomar confronto</button>');
  q('#confirm-consent').checked = false;
  const configurationPanel = q('#duel-game').closest('section');
  configurationPanel.querySelector('.fields').insertAdjacentHTML('afterend', '<p class="platform-note" id="version-hint" hidden>O eFootball precisa estar atualizado com a última versão.</p>');
  const phasePanels = {
    rules: '#rules-form', values: '#values-form', confirmation: '#confirmation-form', room: '#room-form',
    result: '#result-form', review: '#review-form', dispute: '#dispute-form', completed: '#completed-form', expired: '#expired-form'
  };
  q('#confirm-game').closest('dl').insertAdjacentHTML('afterbegin', '<div><dt>Adversário</dt><dd id="confirm-opponent"></dd></div><div><dt>Horário aceito</dt><dd id="confirm-schedule"></dd></div>');
  q('.steps').insertAdjacentHTML('beforebegin', '<div class="flow-banner" id="confrontation-context" hidden><span id="confrontation-context-label"></span><button class="button" id="change-opponent">Trocar adversário</button></div>');
  q('#completed-form .flow-actions').insertAdjacentHTML('beforeend', '<button class="button" id="save-opponent" hidden>Salvar adversário como rival</button>');
  const hub = window.VenzaMatchmakerUI.mount({ onNavigate: destination => navigate(destination), onStart: beginConfrontation });
  function dispatch(event) {
    const previous = duel;
    duel = transition(duel, event);
    if (duel === previous) return;
    if (duel.phase !== previous.phase) q('#confirm-consent').checked = false;
    render();
    if (duel.phase !== previous.phase) {
      const heading = q(phasePanels[duel.phase]).querySelector('h2');
      if (heading.hasAttribute('tabindex')) heading.focus();
      q('#flow-live').textContent = duel.events[duel.events.length - 1];
    }
  }
  function render() {
    const phase = duel.phase;
    q('#home-page').hidden = page !== 'home'; q('#duel-page').hidden = page !== 'duel';
    hub.show(page);
    all('[data-page]').forEach(button => {
      if (!button.closest('nav')) return;
      const current = page === 'home' ? 'home' : page === 'duel' ? 'duel' : 'mygames';
      if (button.dataset.page === current) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    q('#duel-title').textContent = titles[phase];
    q('.duel-heading p').textContent = ['rules', 'values', 'confirmation'].includes(phase) ?
      'Primeiro as regras. Depois, um valor que faça sentido para os dois.' : 'Acompanhe o acordo, a partida e a apuração do resultado.';
    configurationPanel.hidden = Boolean(confrontation) || !['rules', 'values'].includes(phase);
    q('#confrontation-context').hidden = !confrontation;
    q('#change-opponent').hidden = !['rules', 'values', 'confirmation'].includes(phase);
    if (confrontation) {
      q('#confrontation-context-label').textContent = confrontation.opponent.nickname + ' · ' + confrontation.scheduleLabel;
      q('#summary-opponent').textContent = confrontation.opponent.nickname;
      q('#summary-platform').textContent = confrontation.config.platform;
      q('#room-opponent-name').textContent = confrontation.opponent.nickname;
      q('#room-opponent-id').textContent = confrontation.opponent.nickname;
      q('#confirm-opponent').textContent = confrontation.opponent.nickname;
      q('#confirm-schedule').textContent = confrontation.scheduleLabel;
    }
    q('.steps').hidden = !['rules', 'values', 'confirmation'].includes(phase);
    Object.entries(phasePanels).forEach(([key, selector]) => { q(selector).hidden = key !== phase; });
    q('#duel-game').value = duel.game;
    const versions = versionsFor(duel.game), versionSelect = q('#duel-version');
    if (Array.from(versionSelect.options).map(option => option.value).join('|') !== versions.join('|')) {
      versionSelect.replaceChildren(...versions.map(version => new Option(version, version)));
    }
    versionSelect.value = duel.version;
    versionSelect.disabled = versions.length === 1;
    q('#version-hint').hidden = duel.game !== 'eFootball';
    all('[name=draw]').forEach(input => { input.checked = input.value === duel.draw; });
    q('#rule-consent').checked = duel.consent;
    q('#summary-game').textContent = duel.game;
    q('#summary-version').textContent = duel.version;
    q('#summary-rule').textContent = drawLabel();
    q('#send-rule').disabled = !duel.consent || duel.ruleSent;
    q('#simulate-rule').hidden = !duel.ruleSent;
    q('#rival-status').textContent = duel.ruleSent ? 'Regra enviada. Aguardando o adversário simulado.' : 'Adversário aguardando sua proposta.';
    all('.steps .step').forEach((element, i) => {
      const active = phase === 'rules' ? 1 : phase === 'values' ? 2 : 3;
      element.className = 'step' + (i < active ? ' done' : i === active ? ' current' : '');
      if (i === active) element.setAttribute('aria-current', 'step'); else element.removeAttribute('aria-current');
    });
    q('#accepted-rule').textContent = drawLabel() + ' Aceite simulado dos dois participantes.';
    const hasAgreement = !['rules', 'values', 'expired'].includes(phase);
    q('#summary-value').textContent = phase !== 'rules' && phase !== 'expired' && duel.valueCents !== null ? money(duel.valueCents) : 'A combinar';
    q('#summary-pot').textContent = hasAgreement ? money(duel.valueCents * 2) : phase === 'values' ? 'Aguardando acordo' : 'A combinar';
    all('[data-value]').forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.value) * 100 === duel.valueCents)));
    q('#propose-value').disabled = duel.valueCents === null || duel.valueSent;
    q('#proposal').setAttribute('aria-invalid', String(duel.valueCents === null));
    q('#agreement').classList.toggle('error', duel.valueCents === null);
    q('#agreement').textContent = duel.valueCents === null ? 'Informe de R$ 1 a R$ 10.000, com até duas casas decimais.' :
      duel.valueSent ? 'Proposta de ' + money(duel.valueCents) + ' enviada ao adversário simulado.' : 'Sua proposta: ' + money(duel.valueCents) + ' por jogador. Aguardando acordo.';
    q('#value-feedback').hidden = true; q('#value-simulation').hidden = !duel.valueSent || phase !== 'values';
    const active = Boolean(confrontation);
    q('#activity-title').textContent = active ? titles[phase] : 'Tudo pronto para começar';
    q('#activity-description').textContent = active ? duel.game + ' · ' + confrontation.opponent.nickname + ' · ' + confrontation.scheduleLabel : 'Configure seus jogos e escolha entre marcar um confronto ou publicar disponibilidade.';
    q('#resume-duel').hidden = !active;
    q('#resume-duel').textContent = phase === 'completed' ? 'Ver resultado' : phase === 'expired' ? 'Ver proposta encerrada' : 'Retomar confronto';
    if (phase === 'confirmation') {
      q('#confirm-game').textContent = duel.game === 'eFootball' ? 'eFootball / Última versão' : duel.version;
      q('#confirm-draw').textContent = drawLabel(); q('#confirm-value').textContent = money(duel.valueCents);
      q('#confirm-pot').textContent = money(duel.valueCents * 2);
      q('#confirm-duel').disabled = !q('#confirm-consent').checked;
    }
    q('#room-code').textContent = duel.id + ' · Sala de demonstração';
    const platform = confrontation?.config.platform || 'plataforma configurada';
    q('#room-game-instruction').textContent = duel.game === 'eFootball' ? 'Abra o eFootball atualizado com a última versão na plataforma ' + platform + '.' : 'Abra o ' + duel.version + ' na plataforma ' + platform + '. Seu adversário deve usar a mesma edição.';
    q('#own-ready-status').textContent = duel.ownReady ? 'Pronto para jogar' : 'Ainda não está pronto';
    q('#rival-ready-status').textContent = duel.rivalReady ? 'Pronto · simulado' : 'Ainda não está pronto';
    q('#own-ready-status').classList.toggle('ready-state', duel.ownReady);
    q('#rival-ready-status').classList.toggle('ready-state', duel.rivalReady);
    q('#room-status').textContent = duel.ownReady && duel.rivalReady ? 'Ambos prontos' : 'Aguardando jogadores';
    q('#ready-me').disabled = duel.ownReady; q('#ready-rival').disabled = duel.rivalReady;
    q('#finish-play').disabled = !duel.ownReady || !duel.rivalReady;
    if (duel.ownReport) {
      q('#review-score').textContent = scoreLabel(duel.ownReport.score);
      q('#review-proof').textContent = duel.ownReport.evidence.name;
      q('#dispute-own-score').textContent = scoreLabel(duel.ownReport.score);
      q('#dispute-own-proof').textContent = duel.ownReport.evidence.name;
      q('#submitted-proof-score').textContent = scoreLabel(duel.ownReport.score);
      q('#submitted-proof-name').textContent = duel.ownReport.evidence.name + ' · somente nesta aba';
      q('#submitted-proof-example').hidden = duel.ownReport.evidence.kind !== 'example';
      q('#submitted-proof-image').hidden = duel.ownReport.evidence.kind !== 'local';
      if (proofUrl) q('#submitted-proof-image').src = proofUrl;
    }
    q('#submitted-proof').hidden = !duel.ownReport;
    if (duel.rivalReport) q('#dispute-rival-score').textContent = scoreLabel(duel.rivalReport.score);
    q('#send-note').disabled = Boolean(duel.note) || q('#dispute-note').value.trim().length < 10;
    q('#dispute-note').disabled = Boolean(duel.note);
    q('#note-status').textContent = duel.note ? 'Relato demonstrativo registrado: ' + duel.note : '';
    if (phase === 'completed') renderCompleted();
    q('#duel-history').hidden = duel.events.length < 2;
    q('#history-list').replaceChildren(...duel.events.map(message => { const li = document.createElement('li'); li.textContent = message; return li; }));
    q('#save-opponent').hidden = !confrontation || phase !== 'completed';
    q('#save-opponent').disabled = Boolean(confrontation && hub.isRival(confrontation.opponent.id));
    q('#save-opponent').textContent = confrontation && hub.isRival(confrontation.opponent.id) ? 'Adversário salvo nos rivais' : 'Salvar adversário como rival';
    document.title = 'Venza | ' + (page === 'home' ? 'Central de jogos' : page === 'duel' ? titles[phase] : hub.title(page));
    updateResultControls(); updateAdminControls();
  }
  function renderCompleted() {
    const result = duel.settlement;
    const labels = { me: 'Você venceu', rival: 'Vitória do adversário', none: 'Empate sem vencedor', cancelled: 'Confronto anulado' };
    q('#completed-title').textContent = labels[result.winner];
    q('#completed-score').textContent = duel.decision.score ? scoreLabel(duel.decision.score) : '—';
    q('#completed-method').textContent = duel.decision.source === 'consensus' ? 'Placares confirmados pelos dois participantes simulados.' : 'Conclusão por decisão administrativa simulada.';
    q('#completed-stake').textContent = money(duel.valueCents); q('#completed-pot').textContent = money(result.potCents);
    const refund = result.winner === 'none' || result.winner === 'cancelled';
    q('#completed-me-label').textContent = refund ? 'Devolução simulada · você' : 'Destino simulado · você';
    q('#completed-rival-label').textContent = refund ? 'Devolução simulada · adversário' : 'Destino simulado · adversário';
    q('#completed-me').textContent = money(result.meCents); q('#completed-rival').textContent = money(result.rivalCents);
    q('#completed-reason').hidden = !duel.decision.reason;
    q('#completed-reason').textContent = duel.decision.reason ? 'Justificativa simulada: ' + duel.decision.reason : '';
  }
  function navigate(destination, focus = true) {
    page = ['home', 'duel'].includes(destination) || hub.validRoute(destination) ? destination : 'home';
    if (page === 'duel' && !confrontation) page = 'mygames';
    if (location.hash !== '#' + page) { const nextUrl = new URL(location.href); nextUrl.hash = page; history.pushState(null, '', nextUrl.href); }
    render();
    if (focus) {
      if (page === 'home' || page === 'duel') { q(page === 'home' ? '#home-title' : '#duel-title').focus(); window.scrollTo(0, 0); }
      else hub.focus();
    }
  }
  function filterGames() {
    const term = q('#game-search').value.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    let count = 0;
    all('.games .game').forEach(button => { button.hidden = !button.dataset.game.toLowerCase().includes(term); if (!button.hidden) count++; });
    q('#empty-games').hidden = count !== 0;
    q('#game-count').textContent = count + ' ' + (count === 1 ? 'jogo disponível' : 'jogos disponíveis') + ' na prévia';
    q('#search-status').hidden = !term;
    q('#search-status').textContent = count + ' ' + (count === 1 ? 'jogo encontrado.' : 'jogos encontrados.');
  }
  function clearProof() {
    if (proofUrl) URL.revokeObjectURL(proofUrl);
    proofUrl = ''; proof = null; q('#proof-file').value = '';
    q('#proof-image').removeAttribute('src'); q('#proof-image').hidden = true;
    q('#submitted-proof-image').removeAttribute('src'); q('#submitted-proof').open = false;
    q('#proof-example').hidden = true; q('#proof-preview').hidden = true; q('#clear-proof').hidden = true;
    updateResultControls();
  }
  function readScore() {
    const a = q('#own-goals').value, b = q('#rival-goals').value;
    return /^\d{1,2}$/.test(a) && /^\d{1,2}$/.test(b) ? { me: Number(a), rival: Number(b) } : null;
  }
  function updateResultControls(message) {
    const score = readScore(), valid = validScore(score);
    q('#submit-result').disabled = !valid || !proof || duel.phase !== 'result';
    q('#report-error').hidden = Boolean(valid && proof && !message);
    q('#report-error').textContent = message || (!valid ? 'Informe dois placares inteiros de 0 a 99.' : 'Anexe uma imagem ou use o comprovante de demonstração para continuar.');
    q('#proof-example-score').textContent = valid ? scoreLabel(score) : '— × —';
    q('#own-goals').setAttribute('aria-invalid', String(!valid)); q('#rival-goals').setAttribute('aria-invalid', String(!valid));
  }
  function updateAdminControls() {
    const reason = q('#admin-reason').value.trim();
    q('#resolve-dispute').disabled = duel.phase !== 'dispute' || !q('#admin-choice').value || reason.length < 10 || reason.length > 500;
  }
  function resetDuelInputs() {
    clearProof();
    q('#proposal').value = '30'; q('#own-goals').value = '2'; q('#rival-goals').value = '1';
    q('#confirm-consent').checked = false; q('#dispute-note').value = ''; q('#admin-choice').value = ''; q('#admin-reason').value = '';
    q('#flow-live').textContent = ''; q('#duel-history').open = false;
  }
  function beginConfrontation(info) {
    if (confrontation?.proposalId === info.proposalId) { navigate('duel'); return true; }
    if (confrontation && !['rules', 'values', 'confirmation', 'completed', 'expired'].includes(duel.phase)) return false;
    resetDuelInputs(); confrontation = info;
    duel = { ...createDuel({ id: 'DEMO-' + String(++counter).padStart(3, '0'), game: info.game, version: info.config.version, draw: info.config.draw }), valueCents: info.config.valueCents ?? 3000 };
    q('#proposal').value = String(duel.valueCents / 100); navigate('duel'); return true;
  }
  function restart() {
    const gameId = confrontation?.gameId;
    resetDuelInputs(); confrontation = null; duel = createDuel();
    if (gameId) hub.openOpponents(gameId); else navigate('mygames');
  }
  all('[data-page]').forEach(button => button.addEventListener('click', () => {
    q('#game-search').value = ''; filterGames(); navigate(button.dataset.page);
  }));
  all('[data-game]').forEach(button => button.addEventListener('click', () => {
    hub.openGame(button.dataset.game);
  }));
  q('#change-opponent').addEventListener('click', () => { if (confrontation && ['rules', 'values', 'confirmation'].includes(duel.phase)) hub.openOpponents(confrontation.gameId); });
  q('#save-opponent').addEventListener('click', () => { if (confrontation && duel.phase === 'completed') { hub.saveRival(confrontation.opponent.id); render(); } });
  q('#duel-game').addEventListener('change', event => dispatch({ type: 'CONFIGURE', game: event.target.value }));
  q('#duel-version').addEventListener('change', event => dispatch({ type: 'CONFIGURE', version: event.target.value }));
  all('[name=draw]').forEach(input => input.addEventListener('change', () => dispatch({ type: 'CONFIGURE', draw: input.value })));
  q('#rule-consent').addEventListener('change', event => dispatch({ type: 'CONSENT_RULE', value: event.target.checked }));
  const actions = {
    'send-rule': () => dispatch({ type: 'SEND_RULE' }), 'accept-rule': () => dispatch({ type: 'ACCEPT_RULE' }),
    'expire-rule': () => dispatch({ type: 'EXPIRE' }), 'expire-value': () => dispatch({ type: 'EXPIRE' }),
    'back-rules': () => dispatch({ type: 'REVIEW_RULE' }), 'edit-agreement': () => dispatch({ type: 'REVIEW_RULE' }),
    'propose-value': () => dispatch({ type: 'SEND_VALUE' }), 'accept-value': () => dispatch({ type: 'ACCEPT_VALUE' }),
    'confirm-duel': () => dispatch({ type: 'CONFIRM', agreed: q('#confirm-consent').checked }),
    'ready-me': () => dispatch({ type: 'READY', player: 'me' }), 'ready-rival': () => dispatch({ type: 'READY', player: 'rival' }),
    'finish-play': () => dispatch({ type: 'FINISH_PLAY' }),
    'submit-result': () => dispatch({ type: 'REPORT_RESULT', score: readScore(), evidence: proof }),
    'rival-agrees': () => dispatch({ type: 'RIVAL_RESULT', score: { ...duel.ownReport.score } }),
    'rival-disagrees': () => {
      const score = duel.ownReport.score;
      dispatch({ type: 'RIVAL_RESULT', score: score.me === score.rival ? { me: (score.me + 1) % 100, rival: score.rival } : { me: score.rival, rival: score.me } });
    },
    'send-note': () => dispatch({ type: 'SUBMIT_NOTE', note: q('#dispute-note').value }),
    'resolve-dispute': () => dispatch({ type: 'RESOLVE_DISPUTE', choice: q('#admin-choice').value, reason: q('#admin-reason').value }),
    'new-duel': restart, 'retry-duel': restart, 'resume-duel': () => navigate('duel'), 'clear-proof': clearProof
  };
  Object.entries(actions).forEach(([id, handler]) => q('#' + id).addEventListener('click', handler));
  q('#confirm-consent').addEventListener('change', () => { q('#confirm-duel').disabled = !q('#confirm-consent').checked; });
  q('#proposal').addEventListener('input', event => dispatch({ type: 'SET_VALUE', value: event.target.value }));
  all('[data-value]').forEach(button => button.addEventListener('click', () => {
    q('#proposal').value = button.dataset.value; dispatch({ type: 'SET_VALUE', value: button.dataset.value });
  }));
  q('#use-example').addEventListener('click', () => {
    clearProof(); proof = { kind: 'example', name: 'Comprovante de demonstração · sem partida real' };
    q('#proof-example').hidden = false; q('#proof-preview').hidden = false; q('#clear-proof').hidden = false;
    q('#proof-name').textContent = proof.name; updateResultControls();
  });
  q('#proof-file').addEventListener('change', event => {
    const file = event.target.files[0];
    if (!file) return;
    clearProof();
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size === 0 || file.size > 8 * 1024 * 1024) {
      updateResultControls('Selecione uma imagem PNG, JPG ou WebP válida, com até 8 MB.'); return;
    }
    proofUrl = URL.createObjectURL(file); proof = { kind: 'local', name: file.name };
    q('#proof-image').src = proofUrl; q('#proof-image').hidden = false;
    q('#proof-preview').hidden = false; q('#clear-proof').hidden = false;
    q('#proof-name').textContent = file.name + ' · somente nesta aba'; updateResultControls();
  });
  q('#proof-image').addEventListener('error', () => { clearProof(); updateResultControls('Não foi possível ler esta imagem. Escolha outro arquivo ou use a demonstração.'); });
  q('#own-goals').addEventListener('input', () => updateResultControls()); q('#rival-goals').addEventListener('input', () => updateResultControls());
  q('#dispute-note').addEventListener('input', () => { q('#send-note').disabled = Boolean(duel.note) || q('#dispute-note').value.trim().length < 10; });
  q('#admin-choice').addEventListener('change', updateAdminControls); q('#admin-reason').addEventListener('input', updateAdminControls);
  q('#game-search').addEventListener('input', () => { if (page !== 'home') navigate('home', false); filterGames(); });
  window.addEventListener('popstate', () => navigate(location.hash.slice(1) || 'home', false));
  window.addEventListener('hashchange', () => { const target = location.hash.slice(1) || 'home'; if (target !== page) navigate(target); });
  window.addEventListener('pagehide', () => { if (proofUrl) URL.revokeObjectURL(proofUrl); });
  navigate(location.hash.slice(1) || 'home', false);
})();
