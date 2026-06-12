const { Schema, model } = require('mongoose');

const categorySchema = new Schema({
  id: { type: String, required: true },
  name: { type: String, required: true },
  emoji: { type: String, default: '🎫' },
  description: { type: String, default: 'Abrir um ticket' },
  channelCategory: { type: String, default: null }, // Discord category ID
  pingRoles: [{ type: String }], // Role IDs to ping on ticket open
}, { _id: false });

const guildConfigSchema = new Schema({
  guildId: { type: String, required: true, unique: true },

  // Canais
  logChannel: { type: String, default: null },
  transcriptChannel: { type: String, default: null },
  panelChannel: { type: String, default: null },

  // Cargos da staff
  staffRoles: [{ type: String }],
  adminRoles: [{ type: String }],

  // Categorias de tickets
  ticketCategories: { type: [categorySchema], default: [] },

  // Configurações gerais
  maxOpenTickets: { type: Number, default: 3 },
  closeConfirmation: { type: Boolean, default: true },
  dmOnClose: { type: Boolean, default: true },
  ticketCounter: { type: Number, default: 0 },

  // Mensagem do painel
  panelTitle: { type: String, default: '🎫 Sistema de Tickets' },
  panelDescription: { type: String, default: 'Está com dúvidas, problemas ou precisa de suporte? Clique no botão abaixo para abrir um ticket. Nossa equipe analisará sua solicitação e responderá o mais rápido possível. 🚀Clique no botão abaixo para abrir um ticket e nossa equipe irá atendê-lbreveo em .' },
  panelColor: { type: String, default: '#5865F2' },

  // IDs de mensagens dos painéis (para atualização)
  panelMessageId: { type: String, default: null },
}, {
  timestamps: true,
});

module.exports = model('GuildConfig', guildConfigSchema);
