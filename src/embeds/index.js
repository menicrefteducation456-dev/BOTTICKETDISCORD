const { EmbedBuilder } = require('discord.js');

const COLORS = {
  PRIMARY: 0x5865F2,    // Discord Blurple
  SUCCESS: 0x57F287,    // Green
  ERROR: 0xED4245,      // Red
  WARNING: 0xFEE75C,    // Yellow
  INFO: 0x00B0F4,       // Blue
  TICKET: 0x5865F2,     // Blurple para tickets
  CLOSED: 0x747F8D,     // Gray para fechado
  TRANSCRIPT: 0xEB459E, // Pink para transcrições
};

function primaryEmbed(title, description) {
  return new EmbedBuilder()
    .setColor(COLORS.PRIMARY)
    .setTitle(title)
    .setDescription(description)
    .setTimestamp();
}

function successEmbed(title, description) {
  return new EmbedBuilder()
    .setColor(COLORS.SUCCESS)
    .setTitle(`✅ ${title}`)
    .setDescription(description)
    .setTimestamp();
}

function errorEmbed(title, description) {
  return new EmbedBuilder()
    .setColor(COLORS.ERROR)
    .setTitle(`❌ ${title}`)
    .setDescription(description)
    .setTimestamp();
}

function warningEmbed(title, description) {
  return new EmbedBuilder()
    .setColor(COLORS.WARNING)
    .setTitle(`⚠️ ${title}`)
    .setDescription(description)
    .setTimestamp();
}

function infoEmbed(title, description) {
  return new EmbedBuilder()
    .setColor(COLORS.INFO)
    .setTitle(`ℹ️ ${title}`)
    .setDescription(description)
    .setTimestamp();
}

function ticketOpenEmbed(user, ticket, category) {
  return new EmbedBuilder()
    .setColor(COLORS.TICKET)
    .setTitle('🎫 Ticket Aberto')
    .setDescription(
      `Olá ${user}, obrigado por entrar em contato!\n\n` +
      `Nossa equipe irá atendê-lo em breve. Por favor, descreva seu problema ou dúvida com o máximo de detalhes possível.`
    )
    .addFields(
      { name: '👤 Usuário', value: `${user}`, inline: true },
      { name: '📂 Categoria', value: `${category.emoji || '🎫'} ${category.name}`, inline: true },
      { name: '🔢 Número', value: `#${String(ticket.ticketNumber).padStart(4, '0')}`, inline: true },
    )
    .setFooter({ text: 'Use os botões abaixo para gerenciar este ticket' })
    .setTimestamp();
}

function ticketClosedEmbed(closedBy, reason, ticket) {
  return new EmbedBuilder()
    .setColor(COLORS.CLOSED)
    .setTitle('🔒 Ticket Fechado')
    .setDescription(`Este ticket foi fechado por ${closedBy}.`)
    .addFields(
      { name: '📝 Motivo', value: reason || 'Nenhum motivo fornecido', inline: false },
      { name: '🔢 Ticket', value: `#${String(ticket.ticketNumber).padStart(4, '0')}`, inline: true },
      { name: '⏱️ Fechado em', value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: true },
    )
    .setTimestamp();
}

function logEmbed(action, ticket, executor, extra = {}) {
  const actionConfig = {
    open: { color: COLORS.SUCCESS, emoji: '🟢', title: 'Ticket Aberto' },
    close: { color: COLORS.ERROR, emoji: '🔴', title: 'Ticket Fechado' },
    claim: { color: COLORS.INFO, emoji: '🔵', title: 'Ticket Assumido' },
    delete: { color: COLORS.WARNING, emoji: '🟡', title: 'Ticket Excluído' },
    unclaim: { color: COLORS.WARNING, emoji: '🟠', title: 'Ticket Liberado' },
    reopen: { color: COLORS.SUCCESS, emoji: '🟢', title: 'Ticket Reaberto' },
  };

  const cfg = actionConfig[action] || { color: COLORS.PRIMARY, emoji: '⚪', title: action };

  const embed = new EmbedBuilder()
    .setColor(cfg.color)
    .setTitle(`${cfg.emoji} ${cfg.title}`)
    .addFields(
      { name: '🎫 Ticket', value: `#${String(ticket.ticketNumber).padStart(4, '0')} • ${ticket.categoryName}`, inline: true },
      { name: '👤 Usuário', value: `<@${ticket.userId}>`, inline: true },
      { name: '🛡️ Executado por', value: executor ? `<@${executor}>` : 'Sistema', inline: true },
    )
    .setTimestamp();

  if (extra.reason) embed.addFields({ name: '📝 Motivo', value: extra.reason });
  if (extra.transcriptUrl) embed.addFields({ name: '📄 Transcrição', value: `[Clique aqui](${extra.transcriptUrl})` });

  return embed;
}

function panelEmbed(config) {
  const embed = new EmbedBuilder()
    .setColor(parseInt(config.panelColor?.replace('#', '') || '5865F2', 16))
    .setTitle(config.panelTitle || '🎫 Sistema de Tickets')
    .setDescription(config.panelDescription || 'Clique no botão abaixo para abrir um ticket.')
    .setTimestamp();

  if (config.ticketCategories?.length > 0) {
    const categoriesList = config.ticketCategories
      .map(c => `${c.emoji || '🎫'} **${c.name}** — ${c.description || 'Suporte geral'}`)
      .join('\n');
    embed.addFields({ name: '📂 Categorias Disponíveis', value: categoriesList });
  }

  embed.setFooter({ text: 'Responderemos o mais rápido possível!' });
  return embed;
}

module.exports = {
  COLORS,
  primaryEmbed,
  successEmbed,
  errorEmbed,
  warningEmbed,
  infoEmbed,
  ticketOpenEmbed,
  ticketClosedEmbed,
  logEmbed,
  panelEmbed,
};
