(() => {
  'use strict';
  const M = window.VenzaMatchmaker;
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const money = cents => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const format = time => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(time);
  const fieldTime = time => {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(time).map(p => [p.type, p.value]));
    return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
  };
  const parseTime = text => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(text) ? Date.parse(text + ':00-03:00') : NaN;
  function mount({ onNavigate, onStart }) {
    let state = M.createHub(), route = 'home', tab = 'rivals', query = '', feedback = '', focusTarget = '';
    const main = document.querySelector('#main');
    main.querySelector('.foot').insertAdjacentHTML('beforebegin', '<section class="hub-page" id="mygames-page" hidden></section><section class="hub-page" id="game-page" hidden></section><section class="hub-page" id="opponents-page" hidden></section>');
    const nodes = { mygames: document.querySelector('#mygames-page'), game: document.querySelector('#game-page'), opponents: document.querySelector('#opponents-page') };
    const rail = document.querySelector('.rail-games');
    rail.replaceChildren();
    const currentGame = () => route.split('/')[1];
    function dispatch(type, data = {}) {
      const next = M.transition(state, { type, ...data });
      if (next === state) { feedback = 'Não foi possível aplicar esta ação. Confira o horário, a disponibilidade e as preferências.'; return false; }
      state = next; feedback = ''; return true;
    }
    const nav = destination => { feedback = ''; onNavigate(destination); };
    const head = (title, description) => `<div class="page-head"><div><h1 class="hub-heading" tabindex="-1">${escape(title)}</h1><p>${escape(description)}</p></div><span class="quiet">MATCHMAKER · DEMONSTRAÇÃO</span></div><p class="hub-feedback" role="status">${escape(feedback)}</p>`;
    const gameName = id => M.gameById(id)?.name || '';
    function renderRail() {
      const games = M.catalog.filter(game => state.configs[game.id]);
      rail.innerHTML = games.length ? games.map(game => `<button class="rail-game" data-hub-game="${game.id}"><span class="game-icon ${game.id === 'efootball' ? 'ef' : ''}" aria-hidden="true">${game.id === 'fc' ? 'FC' : 'e'}</span>${escape(game.name)}</button>`).join('') : '<p class="hub-rail-empty">Configure um jogo na Central para encontrá-lo aqui.</p>';
    }
    function renderMyGames() {
      const games = M.catalog.filter(game => state.configs[game.id]);
      nodes.mygames.innerHTML = head('Seus jogos', 'Configure seus jogos, encontre um rival ou publique quando quer jogar.') + (games.length ? `<div class="owned-games">${games.map(game => {
        const config = state.configs[game.id], ad = state.ownAds[game.id], active = M.adActive(ad, Date.now());
        return `<article class="owned-game"><div class="owned-game-top"><span class="game-icon ${game.id === 'efootball' ? 'ef' : ''}" aria-hidden="true">${game.id === 'fc' ? 'FC' : 'e'}</span><div><h2>${escape(game.name)}</h2><p>${escape(config.version)} · ${escape(config.platform)}</p></div></div><span class="hub-badge ${active ? 'available' : ''}">${active ? 'Procurando confronto' : 'Procura desativada'}</span><p class="hub-description">${active ? escape(format(ad.start) + ' até ' + format(ad.end) + ' · Brasília') : 'Adicionar o jogo não publica sua disponibilidade.'}</p><div class="flow-actions"><button class="button primary" data-hub-action="opponents" data-id="${game.id}">Marcar confronto</button><button class="button" data-hub-action="availability" data-id="${game.id}">${active ? 'Gerenciar procura' : 'Publicar disponibilidade'}</button><button class="hub-link" data-hub-action="game" data-id="${game.id}">Minhas preferências</button></div></article>`;
      }).join('')}</div>` : '<div class="hub-empty"><h2>Quais jogos você tem?</h2><p>Adicione um jogo da Central e informe sua plataforma. As demais preferências podem ficar para depois.</p><button class="button primary" data-hub-action="catalog">Explorar a Central de jogos</button></div>') + '<p class="platform-note">Contatos, anúncios e propostas são fictícios e ficam apenas nesta aba. Recarregar reinicia a demonstração.</p>';
    }
    function configForm(id) {
      const config = state.configs[id], versions = M.versionsFor(id);
      return `<form id="game-config-form" class="form-panel"><h2>${config ? 'Minhas preferências' : 'Configuração inicial'}</h2><p class="intro">${config ? 'Complete quando quiser. Alterar plataforma ou edição encerra o anúncio anterior.' : 'Só precisamos da plataforma e, no EA SPORTS FC, da edição. A procura começa apenas quando você publicar.'}</p><div class="fields"><label class="field">Plataforma *<select name="platform" required><option value="">Selecione sua plataforma</option>${M.platforms.map(platform => `<option ${config?.platform === platform ? 'selected' : ''}>${escape(platform)}</option>`).join('')}</select></label><label class="field">${id === 'fc' ? 'Edição *' : 'Atualização do jogo'}<select name="version" ${id !== 'fc' ? 'disabled' : 'required'}>${versions.map(version => `<option ${config?.version === version ? 'selected' : ''}>${escape(version)}</option>`).join('')}</select></label></div>${id === 'efootball' ? '<p class="platform-note">Mantenha o eFootball atualizado com a última versão.</p>' : ''}<details class="hub-options"><summary>Personalizar confrontos · opcional</summary><div class="fields"><label class="field">Seu ID dentro do jogo<input name="gameNickname" maxlength="40" value="${escape(config?.gameNickname)}" placeholder="Pode completar depois"></label><label class="field">Valor habitual por jogador (R$)<input name="value" type="number" min="1" max="10000" step="0.01" value="${config?.valueCents ? config.valueCents / 100 : ''}" placeholder="A combinar"></label><label class="field">Regra de empate preferida<select name="draw"><option value="none" ${!config || config.draw === 'none' ? 'selected' : ''}>Empate sem vencedor</option><option value="me" ${config?.draw === 'me' ? 'selected' : ''}>Empate conta como minha vitória</option><option value="rival" ${config?.draw === 'rival' ? 'selected' : ''}>Empate conta como vitória do adversário</option></select></label></div><p class="platform-note">X1 nesta entrega. Preferências preenchem a proposta e ainda precisam do aceite do adversário.</p></details><div class="flow-actions"><button class="button primary" type="submit">${config ? 'Salvar preferências' : 'Adicionar aos seus jogos'}</button></div></form>`;
    }
    function availabilityForm(id) {
      const ad = state.ownAds[id], active = M.adActive(ad, Date.now()), now = Date.now();
      const proposedStart = active ? Math.max(ad.start, Math.ceil((now + 60000) / 60000) * 60000) : now + 3600000;
      const proposedEnd = active && ad.end > proposedStart ? ad.end : proposedStart + 3600000;
      return `<section class="form-panel" id="availability-panel"><h2 tabindex="-1">Procurando confronto</h2><p class="intro">Publique sua disponibilidade. Isso não confirma uma partida automaticamente.</p>${ad ? `<div class="hub-ad-status"><span class="hub-badge ${active ? 'available' : ''}">${active ? 'Anúncio ativo' : 'Anúncio pausado ou encerrado'}</span><p>${escape(format(ad.start) + ' até ' + format(ad.end))} · Brasília</p><p>${ad.allowCounter ? 'Aceita contraproposta de horário.' : 'Não aceita contraproposta de horário.'}</p>${active ? `<button class="button" data-hub-action="pause" data-id="${id}">Pausar procura</button>` : ''}</div>` : ''}<form id="availability-form"><div class="fields"><label class="field">Quando quer jogar?<select name="mode" id="availability-mode"><option value="scheduled">Com horário marcado</option><option value="now">Jogar agora · por 1 hora</option></select></label></div><div class="fields" id="availability-time-fields"><label class="field">Disponível a partir de *<input name="start" type="datetime-local" value="${fieldTime(proposedStart)}" required></label><label class="field">Até *<input name="end" type="datetime-local" value="${fieldTime(proposedEnd)}" required></label></div><label class="check"><input type="checkbox" name="allowCounter" ${!ad || ad.allowCounter ? 'checked' : ''}>Aceito receber contraproposta de horário.</label><p class="platform-note">Horários de Brasília. Sem essa opção, quem encontrar seu anúncio deverá escolher dentro da faixa publicada. A duração máxima nesta prévia é de 24 horas.</p><div class="flow-actions"><button class="button primary" type="submit">${ad ? 'Atualizar disponibilidade' : 'Publicar disponibilidade'}</button></div></form>${active ? `<div class="simulation"><h3>Teste da permissão do seu anúncio</h3><p>${ad.allowCounter ? 'Simule um rival pedindo outro horário. Você ainda precisa aceitar ou recusar.' : 'Seu anúncio bloqueia contrapropostas. A permissão pertence a quem publicou.'}</p><button class="button" data-hub-action="incoming-counter" data-id="${id}" ${ad.allowCounter && M.users.some(user => M.compatible(state, id, user.id)) ? '' : 'disabled'}>Simular contraproposta recebida</button></div>` : ''}</section>`;
    }
    function renderGame(id) {
      const game = M.gameById(id), config = state.configs[id];
      nodes.game.innerHTML = `<div class="breadcrumb"><button data-hub-action="${config ? 'mygames' : 'catalog'}">${config ? 'Seus jogos' : 'Central de jogos'}</button><span>/</span><span>${escape(game.name)}</span></div>` + head(game.name, game.description) + (config ? `<div class="hub-game-actions"><span class="hub-badge">Configurado para confrontos</span><button class="button primary" data-hub-action="opponents" data-id="${id}">Marcar confronto</button></div>` : '') + `<div class="hub-config-grid">${configForm(id)}${config ? availabilityForm(id) : '<aside class="hub-help"><h2>Uma configuração simples</h2><p>Adicionar o jogo não ativa a procura e não envia convites. Em Seus jogos você decide quando publicar sua disponibilidade ou procurar alguém.</p></aside>'}</div>`;
    }
    function candidate(user, id, ad) {
      const compatible = M.compatible(state, id, user.id), saved = state.rivalIds.includes(user.id), account = user.games.find(game => game.id === id);
      return `<article class="hub-candidate"><div class="hub-candidate-person"><span class="avatar" aria-hidden="true">${escape(user.nickname.slice(0, 2).toUpperCase())}</span><div><h3>${escape(user.nickname)}</h3><p>${account ? escape(account.version + ' · ' + account.platform) : 'Não configurou este jogo na demonstração'}</p></div></div>${ad ? `<p class="hub-description">${escape(format(ad.start) + ' até ' + format(ad.end))} · Brasília</p><span class="hub-badge">${ad.allowCounter ? 'Aceita outro horário' : 'Somente o horário anunciado'}</span>` : ''}<p class="platform-note">${compatible ? 'Mesma edição e plataforma declaradas nesta prévia.' : 'Edição ou plataforma diferente da sua configuração.'}</p><div class="flow-actions"><button class="button primary" data-hub-action="select" data-user="${user.id}" ${ad ? `data-ad="${ad.id}"` : ''} ${compatible ? '' : 'disabled'}>Propor confronto</button><button class="button" data-hub-action="${saved ? 'remove-rival' : 'save-rival'}" data-user="${user.id}">${saved ? 'Remover dos rivais' : 'Salvar como rival'}</button></div></article>`;
    }
    function schedulePanel(id) {
      const selected = state.selection?.gameId === id ? state.selection : null;
      if (!selected) return '';
      const user = M.userById(selected.userId), ad = state.ads.find(item => item.id === selected.adId), proposal = state.proposal?.gameId === id ? state.proposal : null;
      const canCounter = !ad || ad.allowCounter;
      if (proposal) {
        const pending = proposal.status === 'pending', myTurn = proposal.lastProposer === 'rival';
        return `<section class="form-panel hub-schedule" id="schedule-panel"><h2 tabindex="-1">${proposal.ownAd ? 'Contraproposta ao seu anúncio' : 'Horário com ' + escape(user.nickname)}</h2><div class="hub-proposed-time">${escape(format(proposal.time))}<small>Horário de Brasília · ${proposal.counter ? 'contraproposta' : 'proposta'}</small></div><p class="intro">${proposal.status === 'accepted' ? 'Horário aceito pelos dois participantes simulados. Continue para combinar as regras.' : proposal.status === 'declined' ? 'O horário foi recusado na demonstração. Você pode escolher outra pessoa ou preparar uma nova proposta.' : myTurn ? 'O adversário sugeriu este horário. A próxima decisão é sua.' : 'Você propôs este horário. Aguardando o adversário simulado.'}</p>${pending && myTurn ? `<div class="flow-actions"><button class="button primary" data-hub-action="accept-time">Aceitar horário e continuar</button><button class="button" data-hub-action="decline-time">Recusar horário</button></div>${canCounter ? `<form id="counter-form"><label class="field">Sugerir outro horário<input name="time" type="datetime-local" value="${fieldTime(proposal.time + 3600000)}" required></label><button class="button" type="submit">Enviar contraproposta</button></form>` : '<p class="platform-note">Este anúncio não recebe contrapropostas. Você pode aceitar ou recusar o novo horário sugerido por quem publicou.</p>'}` : ''}${pending && !myTurn ? '<div class="simulation"><h3>Resposta do adversário simulado</h3><div class="actions"><button class="button primary" data-hub-action="simulate-accept">Simular aceite do horário</button><button class="button" data-hub-action="simulate-counter">Simular outro horário</button><button class="button" data-hub-action="simulate-decline">Simular recusa</button></div></div>' : ''}${proposal.status === 'accepted' ? '<button class="button primary" data-hub-action="continue">Continuar para as regras</button>' : ''}${proposal.status === 'declined' ? '<button class="button" data-hub-action="clear-selection">Escolher outro adversário</button>' : ''}</section>`;
      }
      const suggested = ad ? Math.max(ad.start, Math.ceil((Date.now() + 60000) / 60000) * 60000) : Date.now() + 3600000;
      return `<section class="form-panel hub-schedule" id="schedule-panel"><h2 tabindex="-1">Quando jogar com ${escape(user.nickname)}?</h2><p class="intro">${ad ? escape('Disponibilidade anunciada: ' + format(ad.start) + ' até ' + format(ad.end) + '. ' + (ad.allowCounter ? 'Você também pode propor outro horário.' : 'Este jogador não aceita outro horário.')) : 'Um rival não precisa estar procurando confronto para receber uma proposta.'}</p><form id="schedule-form"><label class="field">Horário proposto *<input id="schedule-time" name="time" type="datetime-local" value="${fieldTime(suggested)}" ${ad && !ad.allowCounter ? `min="${fieldTime(ad.start)}" max="${fieldTime(ad.end)}"` : ''} required></label><p id="schedule-error" class="flow-error" role="status"></p><p class="platform-note">Horário de Brasília. Esta proposta ainda depende do aceite do adversário.</p><div class="flow-actions"><button id="send-schedule" class="button primary" type="submit">Enviar proposta de horário</button><button class="button" type="button" data-hub-action="clear-selection">Escolher outra pessoa</button></div></form></section>`;
    }
    function renderOpponents(id) {
      if (!state.configs[id]) { nodes.opponents.innerHTML = head('Configure seu jogo primeiro', 'Informe plataforma e edição antes de procurar alguém.') + `<button class="button primary" data-hub-action="game" data-id="${id}">Configurar ${escape(gameName(id))}</button>`; return; }
      let list;
      if (tab === 'rivals') list = state.rivalIds.map(M.userById).filter(Boolean).map(user => candidate(user, id)).join('');
      else if (tab === 'search') list = M.searchUsers(query).map(user => candidate(user, id)).join('');
      else list = state.ads.filter(ad => ad.gameId === id && M.adActive(ad, Date.now()) && M.compatible(state, id, ad.userId)).map(ad => candidate(M.userById(ad.userId), id, ad)).join('');
      const config = state.configs[id];
      nodes.opponents.innerHTML = `<div class="breadcrumb"><button data-hub-action="mygames">Seus jogos</button><span>/</span><span>${escape(gameName(id))}</span></div>` + head('Marcar confronto', 'Escolha um rival, procure um jogador ou encontre quem publicou disponibilidade.') + `<p class="hub-current-game">${escape(config.version)} · ${escape(config.platform)} · X1</p><nav class="hub-tabs" aria-label="Como encontrar adversário"><button data-hub-tab="rivals" aria-pressed="${tab === 'rivals'}">Meus rivais</button><button data-hub-tab="search" aria-pressed="${tab === 'search'}">Buscar jogador</button><button data-hub-tab="available" aria-pressed="${tab === 'available'}">Procurando confronto</button></nav>${tab === 'search' ? `<form class="hub-search" id="player-search-form"><label class="field">Nickname ou email completo<input name="query" value="${escape(query)}" placeholder="Ex.: bruno_demo ou bruno@example.com" autocomplete="off" minlength="2" required></label><button class="button" type="submit">Buscar jogador</button></form><p class="platform-note">Contas fictícias. Emails exigem correspondência exata e não aparecem nos cartões.</p>` : ''}<div class="hub-candidates">${list || `<p class="empty">${tab === 'rivals' ? 'Você ainda não salvou rivais. Procure um jogador para adicionar.' : tab === 'search' ? 'Faça uma busca por nickname ou email completo.' : 'Nenhum anúncio compatível está disponível nesta prévia.'}</p>`}</div><p class="platform-note">O filtro desta demonstração exige a mesma edição e a mesma plataforma declaradas. A compatibilidade real e o crossplay ainda dependem de integração e validação por jogo.</p>${schedulePanel(id)}`;
      validateSchedule();
    }
    function validateSchedule() {
      const input = document.querySelector('#schedule-time');
      if (!input) return;
      const error = M.schedulingError(state, parseTime(input.value), Date.now());
      document.querySelector('#schedule-error').textContent = error;
      document.querySelector('#send-schedule').disabled = Boolean(error);
    }
    function render() {
      renderRail();
      for (const [key, node] of Object.entries(nodes)) node.hidden = route !== key && !route.startsWith(key + '/');
      if (route === 'mygames') renderMyGames();
      else if (route.startsWith('game/')) renderGame(currentGame());
      else if (route.startsWith('opponents/')) renderOpponents(currentGame());
    }
    function start() {
      const p = state.proposal;
      if (!p || p.status !== 'accepted') return;
      const ok = onStart({ proposalId: p.id, gameId: p.gameId, game: gameName(p.gameId), config: { ...state.configs[p.gameId] },
        opponent: { id: p.userId, nickname: M.userById(p.userId).nickname }, time: p.time, scheduleLabel: format(p.time) + ' · Brasília' });
      if (ok === false) { feedback = 'Há outro confronto em andamento. Conclua-o ou retome-o antes de abrir esta proposta.'; render(); }
    }
    function act(button) {
      const action = button.dataset.hubAction, id = button.dataset.id || currentGame();
      if (action === 'catalog') nav('home');
      if (action === 'mygames') nav('mygames');
      if (action === 'game') nav('game/' + id);
      if (action === 'availability') { focusTarget = 'availability-panel'; nav('game/' + id); }
      if (action === 'opponents') { tab = 'rivals'; dispatch('CLEAR_SELECTION'); nav('opponents/' + id); }
      if (action === 'save-rival' || action === 'remove-rival') { dispatch(action === 'save-rival' ? 'SAVE_RIVAL' : 'REMOVE_RIVAL', { userId: button.dataset.user }); render(); }
      if (action === 'pause') { dispatch('PAUSE_AD', { gameId: id }); render(); }
      if (action === 'select') { dispatch('SELECT_USER', { gameId: id, userId: button.dataset.user, adId: button.dataset.ad }); render(); focusPanel(); }
      if (action === 'clear-selection') { dispatch('CLEAR_SELECTION'); render(); }
      if (action === 'simulate-counter') { dispatch('COUNTER_SCHEDULE', { actor: 'rival', time: state.proposal.time + 3600000 }); render(); focusPanel(); }
      if (action === 'simulate-decline' || action === 'decline-time') { dispatch('DECLINE_SCHEDULE', { actor: action === 'simulate-decline' ? 'rival' : 'me' }); render(); }
      if (action === 'simulate-accept' || action === 'accept-time') {
        if (dispatch('ACCEPT_SCHEDULE', { actor: action === 'simulate-accept' ? 'rival' : 'me' })) { render(); start(); } else render();
      }
      if (action === 'continue') start();
      if (action === 'incoming-counter') {
        const user = M.users.find(item => M.compatible(state, id, item.id));
        if (user && dispatch('RECEIVE_COUNTER', { gameId: id, userId: user.id, time: state.ownAds[id].end + 1800000 })) { tab = 'rivals'; nav('opponents/' + id); focusPanel(); } else render();
      }
    }
    function focusPanel() { const heading = document.querySelector('#schedule-panel h2'); if (heading) { heading.focus(); heading.scrollIntoView({ block: 'start' }); } }
    Object.values(nodes).forEach(node => {
      node.addEventListener('click', event => {
        const button = event.target.closest('button'); if (!button) return;
        if (button.dataset.hubTab) { tab = button.dataset.hubTab; dispatch('CLEAR_SELECTION'); render(); return; }
        if (button.dataset.hubAction) act(button);
      });
      node.addEventListener('input', event => { if (event.target.id === 'schedule-time') validateSchedule(); });
      node.addEventListener('change', event => {
        if (event.target.id === 'availability-mode') {
          const fields = document.querySelector('#availability-time-fields');
          fields.hidden = event.target.value === 'now'; fields.querySelectorAll('input').forEach(input => { input.required = event.target.value !== 'now'; });
        }
      });
      node.addEventListener('submit', event => {
        event.preventDefault(); const form = event.target, data = new FormData(form), id = currentGame();
        if (form.id === 'game-config-form') {
          if (dispatch('SAVE_CONFIG', { gameId: id, config: { platform: data.get('platform'), version: id === 'efootball' ? 'Última versão' : data.get('version'), gameNickname: data.get('gameNickname'), draw: data.get('draw'), value: data.get('value') ?? '' } })) {
            nav('mygames');
          } else render();
        }
        if (form.id === 'availability-form') {
          const now = Date.now(), immediate = data.get('mode') === 'now';
          const startTime = immediate ? now + 1000 : parseTime(data.get('start'));
          if (dispatch('PUBLISH_AD', { gameId: id, start: startTime, end: immediate ? now + 3600000 : parseTime(data.get('end')), allowCounter: data.has('allowCounter') })) feedback = 'Disponibilidade publicada nesta demonstração. Você pode pausá-la quando quiser.';
          render();
        }
        if (form.id === 'player-search-form') { query = String(data.get('query') || '').trim(); dispatch('CLEAR_SELECTION'); render(); }
        if (form.id === 'schedule-form') { dispatch('SEND_SCHEDULE', { time: parseTime(data.get('time')) }); render(); focusPanel(); }
        if (form.id === 'counter-form') { dispatch('COUNTER_SCHEDULE', { actor: 'me', time: parseTime(data.get('time')) }); render(); focusPanel(); }
      });
    });
    rail.addEventListener('click', event => { const button = event.target.closest('[data-hub-game]'); if (button) nav('game/' + button.dataset.hubGame); });
    return {
      validRoute: value => value === 'mygames' || /^(game|opponents)\/(fc|efootball)$/.test(value),
      show(value) { route = value; render(); },
      title(value) { return value === 'mygames' ? 'Seus jogos' : value.startsWith('opponents/') ? 'Encontrar adversário' : gameName(value.split('/')[1]); },
      focus() {
        const target = focusTarget ? document.querySelector('#' + focusTarget + ' h2') : Object.values(nodes).find(node => !node.hidden)?.querySelector('.hub-heading');
        focusTarget = ''; if (target) { target.focus(); target.scrollIntoView({ block: 'start' }); }
      },
      openGame(name) { const game = M.catalog.find(item => item.name === name); if (game) nav('game/' + game.id); },
      openOpponents(id) { if (state.configs[id]) { tab = 'rivals'; dispatch('CLEAR_SELECTION'); nav('opponents/' + id); } else nav('game/' + id); },
      isRival(userId) { return state.rivalIds.includes(userId); },
      saveRival(userId) { dispatch('SAVE_RIVAL', { userId }); renderRail(); }
    };
  }
  window.VenzaMatchmakerUI = { mount };
})();
