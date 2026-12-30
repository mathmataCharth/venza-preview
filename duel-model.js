/* Transições do protótipo. Nenhum evento movimenta dinheiro ou acessa serviços. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.VenzaDuel = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const games = ['EA SPORTS FC', 'eFootball'];
  const versionsFor = game => game === 'EA SPORTS FC' ? ['EA SPORTS FC 2027', 'EA SPORTS FC 2026'] : game === 'eFootball' ? ['Última versão'] : [];
  const draws = ['none', 'me', 'rival'];
  function createDuel(config = {}) {
    const game = games.includes(config.game) ? config.game : games[0];
    const versions = versionsFor(game);
    return {
      id: config.id || 'DEMO-001', game,
      version: versions.includes(config.version) ? config.version : versions[0],
      draw: draws.includes(config.draw) ? config.draw : 'none', phase: 'rules',
      consent: false, ruleSent: false, valueCents: 3000, valueSent: false,
      confirmed: false, ownReady: false, rivalReady: false,
      ownReport: null, rivalReport: null, note: '', decision: null, settlement: null,
      events: ['Confronto de demonstração preparado.']
    };
  }
  function parseCents(value) {
    const raw = String(value).trim();
    if (!/^\d+(?:[.,]\d{1,2})?$/.test(raw)) return null;
    const [whole, fraction = ''] = raw.replace(',', '.').split('.');
    const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
    return Number.isSafeInteger(cents) && cents >= 100 && cents <= 1000000 ? cents : null;
  }
  const validScore = score => score && Number.isInteger(score.me) && Number.isInteger(score.rival) &&
    score.me >= 0 && score.me <= 99 && score.rival >= 0 && score.rival <= 99;
  function settlementFor(state, score, cancelled = false) {
    const winner = cancelled ? 'cancelled' : score.me > score.rival ? 'me' : score.me < score.rival ? 'rival' : state.draw;
    const refund = winner === 'none' || winner === 'cancelled';
    return {
      winner, potCents: state.valueCents * 2, commissionCents: 0,
      meCents: refund ? state.valueCents : winner === 'me' ? state.valueCents * 2 : 0,
      rivalCents: refund ? state.valueCents : winner === 'rival' ? state.valueCents * 2 : 0,
      illustrative: true
    };
  }
  const next = (state, changes, message) => ({ ...state, ...changes, events: [...state.events, message] });
  function transition(state, event) {
    const editable = state.phase === 'rules' || state.phase === 'values';
    switch (event.type) {
      case 'CONFIGURE': {
        if (!editable) return state;
        const game = event.game === undefined ? state.game : event.game;
        const versions = versionsFor(game);
        const version = event.version === undefined ? (game === state.game ? state.version : versions[0]) : event.version;
        const draw = event.draw === undefined ? state.draw : event.draw;
        if (!games.includes(game) || !versions.includes(version) || !draws.includes(draw)) return state;
        if (game === state.game && version === state.version && draw === state.draw) return state;
        return next(state, { game, version, draw, phase: 'rules', consent: false, ruleSent: false, valueSent: false },
          'Configuração alterada; os dois precisam aceitar o novo acordo.');
      }
      case 'CONSENT_RULE':
        if (state.phase !== 'rules') return state;
        return { ...state, consent: Boolean(event.value), ruleSent: event.value ? state.ruleSent : false };
      case 'SEND_RULE':
        if (state.phase !== 'rules' || !state.consent || state.ruleSent) return state;
        return next(state, { ruleSent: true }, 'Regra de empate enviada.');
      case 'ACCEPT_RULE':
        if (state.phase !== 'rules' || !state.ruleSent || !state.consent) return state;
        return next(state, { phase: 'values' }, 'Adversário simulado aceitou a regra de empate.');
      case 'REVIEW_RULE':
        if (!['values', 'confirmation'].includes(state.phase)) return state;
        return next(state, { phase: 'rules', consent: false, ruleSent: false, valueSent: false, confirmed: false },
          'Acordo reaberto; aceites anteriores invalidados.');
      case 'SET_VALUE':
        if (state.phase !== 'values') return state;
        return { ...state, valueCents: parseCents(event.value), valueSent: false };
      case 'SEND_VALUE':
        if (state.phase !== 'values' || state.valueCents === null || state.valueSent) return state;
        return next(state, { valueSent: true }, 'Proposta de valor enviada.');
      case 'ACCEPT_VALUE':
        if (state.phase !== 'values' || !state.valueSent || state.valueCents === null) return state;
        return next(state, { phase: 'confirmation' }, 'Adversário simulado aceitou o valor por jogador.');
      case 'EXPIRE':
        if (!(state.phase === 'rules' && state.ruleSent) && !(state.phase === 'values' && state.valueSent)) return state;
        return next(state, { phase: 'expired', consent: false, ruleSent: false, valueSent: false },
          'Prazo de aceite expirado na simulação. Nenhum valor reservado.');
      case 'CONFIRM':
        if (state.phase !== 'confirmation' || event.agreed !== true) return state;
        return next(state, { phase: 'room', confirmed: true }, 'Acordo confirmado; sala demonstrativa aberta.');
      case 'READY': {
        if (state.phase !== 'room' || !['me', 'rival'].includes(event.player)) return state;
        const key = event.player === 'me' ? 'ownReady' : 'rivalReady';
        if (state[key]) return state;
        return next(state, { [key]: true }, event.player === 'me' ? 'Você confirmou que está pronto.' : 'Adversário simulado confirmou que está pronto.');
      }
      case 'FINISH_PLAY':
        if (state.phase !== 'room' || !state.ownReady || !state.rivalReady) return state;
        return next(state, { phase: 'result' }, 'Partida encerrada na simulação; aguardando resultado.');
      case 'REPORT_RESULT': {
        if (state.phase !== 'result' || !validScore(event.score) || !event.evidence ||
            !['example', 'local'].includes(event.evidence.kind) || !event.evidence.name) return state;
        return next(state, { phase: 'review', ownReport: {
          score: { me: event.score.me, rival: event.score.rival },
          evidence: { kind: event.evidence.kind, name: String(event.evidence.name).slice(0, 200) }
        } }, 'Seu placar e a referência do comprovante foram registrados nesta aba.');
      }
      case 'RIVAL_RESULT': {
        if (state.phase !== 'review' || !validScore(event.score)) return state;
        const own = state.ownReport.score;
        const rivalReport = { score: { me: event.score.me, rival: event.score.rival }, evidence: 'Comprovante do adversário simulado' };
        if (own.me !== event.score.me || own.rival !== event.score.rival) {
          return next(state, { phase: 'dispute', rivalReport }, 'Placares divergentes; conclusão suspensa para análise.');
        }
        return next(state, { phase: 'completed', rivalReport, settlement: settlementFor(state, own),
          decision: { source: 'consensus', score: own } }, 'Placares coincidem; resultado demonstrativo concluído uma única vez.');
      }
      case 'SUBMIT_NOTE': {
        const note = String(event.note || '').trim();
        if (state.phase !== 'dispute' || note.length < 10 || note.length > 500 || state.note) return state;
        return next(state, { note }, 'Seu relato foi anexado à contestação demonstrativa.');
      }
      case 'RESOLVE_DISPUTE': {
        const reason = String(event.reason || '').trim();
        if (state.phase !== 'dispute' || !['own', 'rival', 'cancel'].includes(event.choice) || reason.length < 10 || reason.length > 500) return state;
        const cancelled = event.choice === 'cancel';
        const score = cancelled ? null : event.choice === 'own' ? state.ownReport.score : state.rivalReport.score;
        return next(state, { phase: 'completed', settlement: settlementFor(state, score, cancelled),
          decision: { source: 'admin-demo', score, reason, choice: event.choice } },
          cancelled ? 'Decisão administrativa simulada: confronto anulado.' : 'Decisão administrativa simulada: resultado definido com justificativa.');
      }
      default: return state;
    }
  }
  return { createDuel, parseCents, validScore, transition, versionsFor };
});
