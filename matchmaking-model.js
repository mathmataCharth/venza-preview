(function (root, factory) {
  const api = factory(typeof module === 'object' && module.exports ? require('./duel-model') : root.VenzaDuel);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.VenzaMatchmaker = api;
})(typeof globalThis === 'object' ? globalThis : this, function (duels) {
  'use strict';
  const catalog = [
    { id: 'fc', name: 'EA SPORTS FC', description: 'Edições 2026 e 2027' },
    { id: 'efootball', name: 'eFootball', description: 'Atualizado na última versão' }
  ];
  const platforms = ['PlayStation 5', 'Xbox Series X|S', 'PC'];
  const gameById = id => catalog.find(game => game.id === id);
  const versionsFor = id => duels.versionsFor(gameById(id)?.name);
  const users = [
    { id: 'bruno', nickname: 'bruno_demo', email: 'bruno@example.com', games: [{ id: 'fc', platform: 'PlayStation 5', version: 'EA SPORTS FC 2027' }, { id: 'efootball', platform: 'PlayStation 5', version: 'Última versão' }] },
    { id: 'livia', nickname: 'livia_demo', email: 'livia@example.com', games: [{ id: 'fc', platform: 'PlayStation 5', version: 'EA SPORTS FC 2027' }, { id: 'efootball', platform: 'PlayStation 5', version: 'Última versão' }] },
    { id: 'rafa', nickname: 'rafa_demo', email: 'rafa@example.com', games: [{ id: 'fc', platform: 'PC', version: 'EA SPORTS FC 2026' }, { id: 'efootball', platform: 'PC', version: 'Última versão' }] },
    { id: 'leo', nickname: 'leo_demo', email: 'leo@example.com', games: [{ id: 'fc', platform: 'Xbox Series X|S', version: 'EA SPORTS FC 2027' }] }
  ];
  const userById = id => users.find(user => user.id === id);
  const future = (time, now) => Number.isSafeInteger(time) && time >= now && time <= now + 90 * 86400000;
  function createHub(now = Date.now()) {
    const hour = Math.ceil((now + 3600000) / 60000) * 60000;
    return {
      configs: {}, rivalIds: ['bruno'], ownAds: {}, selection: null, proposal: null, serial: 0,
      ads: [
        { id: 'fc-livia', gameId: 'fc', userId: 'livia', start: hour, end: hour + 3600000, allowCounter: false },
        { id: 'fc-bruno', gameId: 'fc', userId: 'bruno', start: hour + 7200000, end: hour + 10800000, allowCounter: true },
        { id: 'ef-bruno', gameId: 'efootball', userId: 'bruno', start: hour, end: hour + 3600000, allowCounter: true },
        { id: 'ef-rafa', gameId: 'efootball', userId: 'rafa', start: hour, end: hour + 3600000, allowCounter: false }
      ]
    };
  }
  function compatible(state, gameId, userId) {
    const config = state.configs[gameId];
    return Boolean(config && userById(userId)?.games.some(game => game.id === gameId && game.platform === config.platform && game.version === config.version));
  }
  function searchUsers(query) {
    const term = String(query || '').trim().toLowerCase();
    if (term.length < 2) return [];
    return users.filter(user => term.includes('@') ? user.email.toLowerCase() === term : user.nickname.toLowerCase().includes(term));
  }
  const adActive = (ad, now) => Boolean(ad && ad.active !== false && ad.end > now);
  function schedulingError(state, time, now) {
    const selected = state.selection;
    if (!selected || !compatible(state, selected.gameId, selected.userId)) return 'Escolha um jogador com a mesma edição e plataforma desta prévia.';
    if (!future(time, now)) return 'Escolha um horário futuro, até 90 dias a partir de agora.';
    if (selected.adId) {
      const ad = state.ads.find(item => item.id === selected.adId);
      if (!adActive(ad, now)) return 'Este anúncio de disponibilidade expirou.';
      if (!ad.allowCounter && (time < Math.max(ad.start, now) || time > ad.end)) return 'Este jogador não aceita outro horário. Escolha dentro da faixa anunciada.';
    }
    return '';
  }
  function transition(state, event, now = Date.now()) {
    switch (event.type) {
      case 'SAVE_CONFIG': {
        const config = event.config || {};
        if (!gameById(event.gameId) || !platforms.includes(config.platform) || !versionsFor(event.gameId).includes(config.version)) return state;
        const valueCents = config.value === '' || config.value === undefined ? null : duels.parseCents(config.value);
        if (config.value !== '' && config.value !== undefined && valueCents === null) return state;
        const previous = state.configs[event.gameId];
        const changed = previous && (previous.platform !== config.platform || previous.version !== config.version);
        const ownAds = { ...state.ownAds };
        if (changed) delete ownAds[event.gameId];
        return { ...state, configs: { ...state.configs, [event.gameId]: {
          platform: config.platform, version: config.version, gameNickname: String(config.gameNickname || '').trim().slice(0, 40),
          draw: ['none', 'me', 'rival'].includes(config.draw) ? config.draw : 'none', valueCents
        } }, ownAds, selection: null, proposal: null };
      }
      case 'SAVE_RIVAL':
        return !userById(event.userId) || state.rivalIds.includes(event.userId) ? state : { ...state, rivalIds: [...state.rivalIds, event.userId] };
      case 'REMOVE_RIVAL':
        return { ...state, rivalIds: state.rivalIds.filter(id => id !== event.userId) };
      case 'PUBLISH_AD': {
        if (!state.configs[event.gameId] || !future(event.start, now) || !future(event.end, now) || event.end <= event.start || event.end - event.start > 86400000) return state;
        return { ...state, ownAds: { ...state.ownAds, [event.gameId]: {
          gameId: event.gameId, start: event.start, end: event.end, allowCounter: Boolean(event.allowCounter), active: true
        } }, proposal: state.proposal?.ownAd && state.proposal.gameId === event.gameId ? null : state.proposal };
      }
      case 'PAUSE_AD': {
        if (!state.ownAds[event.gameId]) return state;
        return { ...state, ownAds: { ...state.ownAds, [event.gameId]: { ...state.ownAds[event.gameId], active: false } },
          proposal: state.proposal?.ownAd && state.proposal.gameId === event.gameId ? null : state.proposal };
      }
      case 'CLEAR_SELECTION': return { ...state, selection: null, proposal: null };
      case 'SELECT_USER': {
        if (!compatible(state, event.gameId, event.userId)) return state;
        const ad = event.adId ? state.ads.find(item => item.id === event.adId) : null;
        if (event.adId && (!adActive(ad, now) || ad.userId !== event.userId || ad.gameId !== event.gameId)) return state;
        return { ...state, selection: { gameId: event.gameId, userId: event.userId, adId: ad?.id || null }, proposal: null };
      }
      case 'SEND_SCHEDULE': {
        if (state.proposal?.status === 'pending' || schedulingError(state, event.time, now)) return state;
        const selection = state.selection;
        const ad = state.ads.find(item => item.id === selection.adId);
        return { ...state, serial: state.serial + 1, proposal: {
          id: 'AGENDA-' + (state.serial + 1), gameId: selection.gameId, userId: selection.userId, adId: selection.adId,
          ownAd: false, time: event.time, lastProposer: 'me', status: 'pending', counter: Boolean(ad && (event.time < ad.start || event.time > ad.end))
        } };
      }
      case 'RECEIVE_COUNTER': {
        const ad = state.ownAds[event.gameId];
        if (!adActive(ad, now) || !ad.allowCounter || !compatible(state, event.gameId, event.userId) || !future(event.time, now) || state.proposal?.status === 'pending') return state;
        return { ...state, serial: state.serial + 1, selection: { gameId: event.gameId, userId: event.userId, adId: null }, proposal: {
          id: 'AGENDA-' + (state.serial + 1), gameId: event.gameId, userId: event.userId, adId: null, ownAd: true,
          time: event.time, lastProposer: 'rival', status: 'pending', counter: true
        } };
      }
      case 'COUNTER_SCHEDULE': {
        const p = state.proposal;
        if (!p || p.status !== 'pending' || !['me', 'rival'].includes(event.actor) || event.actor === p.lastProposer || !future(event.time, now)) return state;
        if (p.ownAd) {
          const ad = state.ownAds[p.gameId];
          if (!adActive(ad, now) || event.actor === 'rival' && !ad.allowCounter) return state;
        } else if (p.adId) {
          const ad = state.ads.find(item => item.id === p.adId);
          if (!adActive(ad, now) || event.actor === 'me' && !ad.allowCounter) return state;
        }
        return { ...state, proposal: { ...p, time: event.time, lastProposer: event.actor, counter: true } };
      }
      case 'ACCEPT_SCHEDULE': {
        const p = state.proposal;
        if (!p || p.status !== 'pending' || !['me', 'rival'].includes(event.actor) || p.lastProposer === event.actor || !future(p.time, now) || !compatible(state, p.gameId, p.userId)) return state;
        if (p.ownAd && !adActive(state.ownAds[p.gameId], now) || p.adId && !adActive(state.ads.find(ad => ad.id === p.adId), now)) return state;
        return { ...state, proposal: { ...p, status: 'accepted' } };
      }
      case 'DECLINE_SCHEDULE': {
        const p = state.proposal;
        return !p || p.status !== 'pending' || !['me', 'rival'].includes(event.actor) || p.lastProposer === event.actor ? state : { ...state, proposal: { ...p, status: 'declined' } };
      }
      default: return state;
    }
  }
  return { catalog, platforms, users, gameById, userById, versionsFor, createHub, transition, compatible, searchUsers, adActive, schedulingError };
});
