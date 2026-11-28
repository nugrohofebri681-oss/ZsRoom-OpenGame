import type { Game } from '../core/game';
import type { Npc } from '../npc/npc';

// Branching dialogue scripts. Each script is an async function over the Game
// API so it can branch on story flags, inventory and time of day, offer
// choices, and trigger actions (quests, shops, money). All text is localized.

type Script = (g: Game, npc?: Npc) => Promise<void>;

const SCRIPTS: Record<string, Script> = {
  async mak(g) {
    const q = g.flags.q_gula as string | undefined;
    if (!q) {
      const c = await g.say('npc.mak', 'd.mak.1', ['d.mak.1a', 'd.mak.1b']);
      g.flags.mak_choice = c;
      await g.say('npc.mak', 'd.mak.2');
      g.addMoney(20000); g.sfx('coin');
      g.flags.q_gula = 'active';
      g.setQuest('q.gula');
      return;
    }
    if (q === 'active') {
      if (g.has('gula')) {
        g.addItem('gula', -1);
        await g.say('npc.mak', 'd.mak.done');
        g.flags.q_gula = 'done';
        g.completeQuest('q.gula');
        g.addItem('timphan', 1);
        g.flags.q_kopi = 'active';
        g.setQuest('q.kopi');
      } else {
        await g.say('npc.mak', 'd.mak.wait');
      }
      return;
    }
    await g.say('npc.mak', g.period === 'night' || g.period === 'evening' ? 'd.mak.night' : 'd.mak.after');
  },

  async kakNisa(g) {
    const c = await g.say('npc.kakNisa', 'd.nisa.1', ['d.nisa.shop', 'd.nisa.chat', 'd.nisa.bye']);
    if (c === 0) {
      if (g.flags.q_gula === 'active' && !g.has('gula')) await g.say('npc.kakNisa', 'd.nisa.gula');
      await g.openShop('loc.store', ['gula', 'roti', 'teh', 'air', 'mi', 'eskrim', 'cokelat']);
      if (g.has('gula') && g.flags.q_gula === 'active') g.setQuest('q.gulaBack');
    } else if (c === 1) {
      await g.say('npc.kakNisa', 'd.nisa.chat1');
    }
  },

  async bangJi(g) {
    const c = await g.say('npc.bangJi', 'd.ji.1', ['d.ji.order', 'd.ji.chat', 'd.nisa.bye']);
    if (c === 0) await g.openShop('loc.warkop', ['sanger', 'kopiHitam', 'timphan', 'rotiSelai']);
    else if (c === 1) { await g.say('npc.bangJi', 'd.ji.chat1'); g.flags.learned_tarik = true; }
  },

  async dimas(g) {
    if (g.flags.dimas_talked) { await g.say('npc.dimas', 'd.dimas.again'); return; }
    const a = await g.say('npc.dimas', 'd.dimas.1', ['d.dimas.1a', 'd.dimas.1b']);
    if (a === 0) {
      const b = await g.say('npc.dimas', 'd.dimas.2', ['d.dimas.2a', 'd.dimas.2b']);
      await g.say('npc.dimas', b === 0 ? 'd.dimas.3a' : 'd.dimas.3b');
      g.flags.sabang_interest = b === 0;
    }
    g.flags.dimas_talked = true;
    g.addItem('sanger', 1);
    if (g.flags.q_kopi === 'active') { g.flags.q_kopi = 'done'; g.completeQuest('q.kopi'); g.setQuest('q.free'); }
  },

  async pakRT(g) { await g.say('npc.pakRT', g.period === 'night' || g.period === 'evening' ? 'd.rt.night' : 'd.rt.1'); },
  async bukRos(g) { await g.say('npc.bukRos', 'd.ros.1'); await g.say('npc.bukRos', 'd.ros.2'); },
  async elder(g) { await g.say('npc.elder', 'd.elder.1'); },
  async student1(g) { await g.say('npc.student1', 'd.student1.1'); },
  async student2(g) { await g.say('npc.student2', 'd.student2.1'); },
  async customer(g) { await g.say(null, 'd.customer.1'); },
};

export async function runDialogue(g: Game, id: string, npc?: Npc) {
  const s = SCRIPTS[id];
  if (s) await s(g, npc);
}
