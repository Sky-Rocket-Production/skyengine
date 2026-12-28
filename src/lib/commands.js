// commands.js — slash-command parser for the Telegram bot + command list used by /help.
// Admin actions go through /command or the interactive /start; plain text goes to the model.

/**
 * Parse a message into a slash command.
 * @returns {{cmd:string, args:string, argList:string[]}|null} null when not a command.
 */
export function scopeKeyboard(mode) {
  return {
    inline_keyboard: [
      mode === 'outside'
        ? [{ text: '🔒 Switch to org-mode', callback_data: 'm:scope:org' }]
        : [{ text: '🔓 Switch to outside-org-mode', callback_data: 'm:scope:outside' }],
      [{ text: '« Back', callback_data: 'm:back' }],
    ],
  };
}

export function scopeConfirmKeyboard() {
  return {
    inline_keyboard: [
      [{ text: '⚠️ Confirm outside-org-mode', callback_data: 'm:scope:yes' }],
      [{ text: '« Back', callback_data: 'm:back' }],
    ],
  };
}

export function parseCommand(text) {
  const t = String(text || '').trim();
  if (!t.startsWith('/')) return null;
  const [head, ...rest] = t.slice(1).split(/\s+/);
  const cmd = head.split('@')[0].toLowerCase();
  if (!cmd) return null;
  return { cmd, args: rest.join(' '), argList: rest };
}

/**
 * Inline keyboard (BotFather style) for the interactive menu.
 * @param {'top'|'model'|'modeldel'|'wallets'|'cancel'} page
 */
export function menuKeyboard(page = 'top') {
  const k = (text, data) => ({ text, callback_data: data });
  if (page === 'model') {
    return {
      inline_keyboard: [
        [k('✏️ Change URL + key', 'm:model:set'), k('⚙️ Advanced', 'm:model:adv')],
        [k('☁️ Codespace', 'm:cs'), k('« Back', 'm:back')],
      ],
    };
  }
  if (page === 'modeladv') {
    return {
      inline_keyboard: [
        [k('🗑 Delete model', 'm:model:del')],
        [k('« Back', 'm:back')],
      ],
    };
  }
  if (page === 'cs') {
    return {
      inline_keyboard: [
        [k('🚀 Start', 'm:cs:start'), k('🛑 Stop', 'm:cs:stop')],
        [k('⚙️ Advanced', 'm:cs:adv'), k('« Back', 'm:back')],
      ],
    };
  }
  if (page === 'csadv') {
    return {
      inline_keyboard: [
        [k('🔌 Test endpoint', 'm:cs:test'), k('🔗 Open Codespace', 'm:cs:link')],
        [k('🩺 Diagnose token', 'm:cs:diag'), k('« Back', 'm:back')],
      ],
    };
  }
  if (page === 'modeldel') {
    return {
      inline_keyboard: [
        [k('⚠️ Confirm delete', 'm:model:yes')],
        [k('« Cancel', 'm:top')],
      ],
    };
  }
  if (page === 'wallets') {
    return {
      inline_keyboard: [
        [k('➕ Add wallet', 'm:watch:add'), k('⚙️ Advanced', 'm:wallets:adv')],
        [k('« Back', 'm:back')],
      ],
    };
  }
  if (page === 'walletsadv') {
    return {
      inline_keyboard: [
        [k('⏹ Stop watching', 'm:watch:del'), k('💰 Balance', 'm:bal')],
        [k('« Back', 'm:back')],
      ],
    };
  }
  if (page === 'finance') {
    return {
      inline_keyboard: [
        [k('💰 Balance', 'm:bal'), k('🧾 Cost', 'm:cost')],
        [k('📈 Chart', 'm:chart'), k('« Back', 'm:back')],
      ],
    };
  }
  if (page === 'logout') {
    return {
      inline_keyboard: [
        [k('⚠️ Confirm logout', 'm:logout:yes')],
        [k('« Back', 'm:back')],
      ],
    };
  }
  if (page === 'login') {
    return { inline_keyboard: [[k('🔑 Login', 'm:login')]] };
  }
  if (page === 'cancel') {
    return { inline_keyboard: [[k('✖️ Cancel input', 'm:cancel')]] };
  }
  if (page === 'sessionview') {
    return { inline_keyboard: [[k('« Back', 'm:back')]] };
  }
  if (page === 'result') {
    return { inline_keyboard: [[k('« Back', 'm:back')]] };
  }
  return {
    inline_keyboard: [
      [k('🤖 Model', 'm:model'), k('🗂 Sessions', 'm:sessions')],
      [k('👛 Wallets', 'm:wallets'), k('💰 Finance', 'm:finance')],
      [k('🏢 Org', 'm:org'), k('ℹ️ Status', 'm:status')],
      [k('🔒 Scope', 'm:scope'), k('🚪 Logout', 'm:logout')],
    ],
  };
}