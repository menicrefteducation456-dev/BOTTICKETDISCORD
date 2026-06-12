const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const Ticket = require('../models/Ticket');
const { getOrCreateConfig, isStaff } = require('../utils/ticketUtils');
const { COLORS, errorEmbed } = require('../embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('tickets')
    .setDescription('Listar tickets abertos')
    .addStringOption(opt =>
      opt.setName('filtro')
        .setDescription('Filtrar tickets')
        .addChoices(
          { name: '🟢 Abertos', value: 'open' },
          { name: '🔴 Fechados', value: 'closed' },
          { name: '🔵 Sem responsável', value: 'unclaimed' },
          { name: '🛡️ Meus tickets (staff)', value: 'mine' },
        )
    ),

  async execute(interaction) {
    const config = await getOrCreateConfig(interaction.guild.id);
    if (!isStaff(interaction.member, config)) {
      return interaction.reply({ embeds: [errorEmbed('Sem Permissão', 'Apenas a staff pode listar tickets.')], ephemeral: true });
    }

    await interaction.deferReply({ ephemeral: true });

    const filtro = interaction.options.getString('filtro') || 'open';
    let query = { guildId: interaction.guild.id };

    if (filtro === 'open') query.status = 'open';
    else if (filtro === 'closed') query.status = 'closed';
    else if (filtro === 'unclaimed') { query.status = 'open'; query.claimedBy = null; }
    else if (filtro === 'mine') { query.status = 'open'; query.claimedBy = interaction.user.id; }

    const tickets = await Ticket.find(query).sort({ createdAt: -1 }).limit(25);

    if (tickets.length === 0) {
      return interaction.editReply({ embeds: [{ color: COLORS.INFO, description: '📭 Nenhum ticket encontrado.' }] });
    }

    const lines = tickets.map(t => {
      const num = `#${String(t.ticketNumber).padStart(4, '0')}`;
      const claimed = t.claimedBy ? `🛡️ <@${t.claimedBy}>` : '⬜ Livre';
      return `${num} • <@${t.userId}> • ${t.categoryName} • ${claimed} • <#${t.channelId}>`;
    });

    const embed = new EmbedBuilder()
      .setColor(COLORS.PRIMARY)
      .setTitle(`🎫 Tickets — ${filtro}`)
      .setDescription(lines.join('\n'))
      .setFooter({ text: `${tickets.length} ticket(s) encontrado(s)` })
      .setTimestamp();

    return interaction.editReply({ embeds: [embed] });
  },
};
