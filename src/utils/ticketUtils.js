const {
  PermissionsBitField,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  ChannelType,
} = require('discord.js');
const GuildConfig = require('../models/GuildConfig');
const Ticket = require('../models/Ticket');
const { ticketOpenEmbed, logEmbed } = require('../embeds');

/**
 * Retorna ou cria configuração do servidor
 */
async function getOrCreateConfig(guildId) {
  let config = await GuildConfig.findOne({ guildId });
  if (!config) {
    config = await GuildConfig.create({ guildId });
  }
  return config;
}

/**
 * Verifica se o membro é staff
 */
function isStaff(member, config) {
  if (member.permissions.has(PermissionsBitField.Flags.Administrator)) return true;
  const roles = [...config.staffRoles, ...config.adminRoles];
  return roles.some(r => member.roles.cache.has(r));
}

/**
 * Verifica se o membro é admin do bot
 */
function isAdmin(member, config) {
  if (member.permissions.has(PermissionsBitField.Flags.Administrator)) return true;
  return config.adminRoles.some(r => member.roles.cache.has(r));
}

/**
 * Conta tickets abertos do usuário
 */
async function countOpenTickets(guildId, userId) {
  return Ticket.countDocuments({ guildId, userId, status: 'open' });
}

/**
 * Cria um novo ticket
 */
async function createTicket(guild, user, config, category) {
  // Incrementar contador
  config.ticketCounter += 1;
  await config.save();

  const ticketNumber = config.ticketCounter;
  const channelName = `ticket-${String(ticketNumber).padStart(4, '0')}`;

  // Permissões do canal
  const permissionOverwrites = [
    {
      id: guild.id,
      deny: [PermissionsBitField.Flags.ViewChannel],
    },
    {
      id: user.id,
      allow: [
        PermissionsBitField.Flags.ViewChannel,
        PermissionsBitField.Flags.SendMessages,
        PermissionsBitField.Flags.ReadMessageHistory,
        PermissionsBitField.Flags.AttachFiles,
        PermissionsBitField.Flags.EmbedLinks,
      ],
    },
    {
      id: guild.members.me.id,
      allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.ManageChannels],
    },
  ];

  // Adicionar permissões para cargos da staff
  for (const roleId of [...config.staffRoles, ...config.adminRoles]) {
    try {
      permissionOverwrites.push({
        id: roleId,
        allow: [
          PermissionsBitField.Flags.ViewChannel,
          PermissionsBitField.Flags.SendMessages,
          PermissionsBitField.Flags.ReadMessageHistory,
          PermissionsBitField.Flags.AttachFiles,
        ],
      });
    } catch {}
  }

  // Permissões específicas da categoria
  for (const roleId of (category.pingRoles || [])) {
    if (!config.staffRoles.includes(roleId) && !config.adminRoles.includes(roleId)) {
      try {
        permissionOverwrites.push({
          id: roleId,
          allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.ReadMessageHistory],
        });
      } catch {}
    }
  }

  // Criar canal
  const channelOptions = {
    name: channelName,
    type: ChannelType.GuildText,
    topic: `Ticket de ${user.tag} | Categoria: ${category.name} | ID: ${user.id}`,
    permissionOverwrites,
  };

  if (category.channelCategory) {
    channelOptions.parent = category.channelCategory;
  }

  const channel = await guild.channels.create(channelOptions);

  // Salvar ticket no banco
  const ticket = await Ticket.create({
    guildId: guild.id,
    channelId: channel.id,
    ticketNumber,
    userId: user.id,
    userTag: user.tag,
    categoryId: category.id,
    categoryName: category.name,
  });

  // Ping de menções
  const pings = [];
  if (category.pingRoles?.length > 0) {
    pings.push(...category.pingRoles.map(r => `<@&${r}>`));
  }
  if (pings.length > 0) {
    await channel.send({ content: pings.join(' '), allowedMentions: { roles: category.pingRoles } });
  }

  // Enviar embed de abertura
  const embed = ticketOpenEmbed(user, ticket, category);
  const row = memberTicketButtons();

  await channel.send({
    content: `<@${user.id}>`,
    embeds: [embed],
    components: [row],
  });

  return { ticket, channel };
}

/**
 * Botões do painel de membro
 */
function memberTicketButtons() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('ticket_close')
      .setLabel('Fechar Ticket')
      .setEmoji('🔒')
      .setStyle(ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId('ticket_staff_panel')
      .setLabel('Painel da Staff')
      .setEmoji('🛡️')
      .setStyle(ButtonStyle.Secondary),
  );
}

/**
 * Botões do painel da staff
 */
function staffTicketButtons(ticket) {
  const isClaimed = !!ticket.claimedBy;

  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('ticket_claim')
      .setLabel(isClaimed ? 'Liberar' : 'Assumir')
      .setEmoji(isClaimed ? '🔓' : '🛡️')
      .setStyle(isClaimed ? ButtonStyle.Secondary : ButtonStyle.Primary)
      .setDisabled(false),
    new ButtonBuilder()
      .setCustomId('ticket_add_user')
      .setLabel('Adicionar')
      .setEmoji('➕')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('ticket_transcript')
      .setLabel('Transcrição')
      .setEmoji('📄')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('ticket_close')
      .setLabel('Fechar')
      .setEmoji('🔒')
      .setStyle(ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId('ticket_delete')
      .setLabel('Excluir')
      .setEmoji('🗑️')
      .setStyle(ButtonStyle.Danger),
  );
}

/**
 * Gera transcrição HTML do ticket
 */
async function generateTranscript(channel, ticket) {
  const messages = await channel.messages.fetch({ limit: 100 });
  const sortedMessages = [...messages.values()].reverse();

  const lines = sortedMessages.map(msg => {
    const time = new Date(msg.createdTimestamp).toLocaleString('pt-BR');
    const content = msg.content || '';
    const embeds = msg.embeds.length > 0 ? `[${msg.embeds.length} embed(s)]` : '';
    const attachments = msg.attachments.size > 0 ? `[${msg.attachments.size} anexo(s)]` : '';
    return `[${time}] ${msg.author.tag}: ${[content, embeds, attachments].filter(Boolean).join(' ')}`;
  });

  return lines.join('\n');
}

/**
 * Envia log para o canal de logs
 */
async function sendLog(client, config, action, ticket, executorId, extra = {}) {
  if (!config.logChannel) return;

  try {
    const logChannel = await client.channels.fetch(config.logChannel).catch(() => null);
    if (!logChannel) return;

    const embed = logEmbed(action, ticket, executorId, extra);
    await logChannel.send({ embeds: [embed] });
  } catch (error) {
    console.error('Erro ao enviar log:', error);
  }
}

/**
 * Cria select menu de categorias
 */
function categorySelectMenu(categories) {
  if (categories.length === 0) {
    return new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('ticket_open_general')
        .setLabel('Abrir Ticket')
        .setEmoji('🎫')
        .setStyle(ButtonStyle.Primary),
    );
  }

  if (categories.length === 1) {
    return new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`ticket_open_${categories[0].id}`)
        .setLabel(`${categories[0].name}`)
        .setEmoji(categories[0].emoji || '🎫')
        .setStyle(ButtonStyle.Primary),
    );
  }

  const options = categories.map(cat => ({
    label: cat.name,
    description: cat.description || 'Abrir ticket nesta categoria',
    value: cat.id,
    emoji: cat.emoji || '🎫',
  }));

  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId('ticket_select_category')
      .setPlaceholder('Selecione uma categoria...')
      .addOptions(options),
  );
}

module.exports = {
  getOrCreateConfig,
  isStaff,
  isAdmin,
  countOpenTickets,
  createTicket,
  memberTicketButtons,
  staffTicketButtons,
  generateTranscript,
  sendLog,
  categorySelectMenu,
};
