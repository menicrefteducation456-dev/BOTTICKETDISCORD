const { Schema, model } = require('mongoose');

const messageLogSchema = new Schema({
  authorId: { type: String, required: true },
  authorTag: { type: String, required: true },
  authorAvatar: { type: String },
  content: { type: String, default: '' },
  attachments: [{ type: String }],
  embeds: { type: Number, default: 0 },
  timestamp: { type: Date, default: Date.now },
}, { _id: false });

const ticketSchema = new Schema({
  guildId: { type: String, required: true },
  channelId: { type: String, required: true, unique: true },
  ticketNumber: { type: Number, required: true },

  // Usuário que abriu o ticket
  userId: { type: String, required: true },
  userTag: { type: String, required: true },

  // Categoria
  categoryId: { type: String, default: 'general' },
  categoryName: { type: String, default: 'Geral' },

  // Status: open, closed, deleted
  status: { type: String, enum: ['open', 'closed', 'deleted'], default: 'open' },

  // Staff que assumiu o ticket
  claimedBy: { type: String, default: null },
  claimedByTag: { type: String, default: null },
  claimedAt: { type: Date, default: null },

  // Fechamento
  closedBy: { type: String, default: null },
  closedByTag: { type: String, default: null },
  closedAt: { type: Date, default: null },
  closeReason: { type: String, default: null },

  // Participantes adicionados ao ticket
  participants: [{ type: String }],

  // Transcrição
  messages: [messageLogSchema],
  transcriptUrl: { type: String, default: null },

  // Avaliação
  rating: { type: Number, default: null },
  ratingComment: { type: String, default: null },
}, {
  timestamps: true,
});

ticketSchema.index({ guildId: 1, ticketNumber: 1 });
ticketSchema.index({ guildId: 1, userId: 1, status: 1 });

module.exports = model('Ticket', ticketSchema);
