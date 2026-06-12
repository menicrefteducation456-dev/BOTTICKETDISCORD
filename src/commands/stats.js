const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const Ticket = require('../models/Ticket');
const { getOrCreateConfig, isStaff } = require('../utils/ticketUtils');
const { COLORS, errorEmbed } = require('../embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('stats')
    .setDescription('Ver estatísticas dos tickets')
    .addUserOption(opt => opt.setName('usuario').setDescription('Ver stats de um usuário específico').setRequired(false)),

  async execute(interaction) {
    const config = await getOrCreateConfig(interaction.guild.id);

    const targetUser = interaction.options.getUser('usuario');

    // Stats de usuário específico
    if (targetUser) {
      if (!isStaff(interaction.member, config) && targetUser.id !== interaction.user.id) {
        return interaction.reply({ embeds: [errorEmbed('Sem Permissão', 'Você só pode ver suas próprias estatísticas.')], ephemeral: true });
      }

      const userTickets = await Ticket.find({ guildId: interaction.guild.id, userId: targetUser.id });
      const open = userTickets.filter(t => t.status === 'open').length;
      const closed = userTickets.filter(t => t.status === 'closed').length;
      const deleted = userTickets.filter(t => t.status === 'deleted').length;

      const embed = new EmbedBuilder()
        .setColor(COLORS.PRIMARY)
        .setTitle(`📊 Stats de ${targetUser.tag}`)
        .setThumbnail(targetUser.displayAvatarURL())
        .addFields(
          { name: '🟢 Abertos', value: String(open), inline: true },
          { name: '🔴 Fechados', value: String(closed), inline: true },
          { name: '🗑️ Excluídos', value: String(deleted), inline: true },
          { name: '📊 Total', value: String(userTickets.length), inline: true },
        )
        .setTimestamp();

      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    // Stats gerais do servidor (staff only)
    if (!isStaff(interaction.member, config)) {
      return interaction.reply({ embeds: [errorEmbed('Sem Permissão', 'Apenas a staff pode ver estatísticas gerais.')], ephemeral: true });
    }

    await interaction.deferReply({ ephemeral: true });

    const [total, open, closed, deleted] = await Promise.all([
      Ticket.countDocuments({ guildId: interaction.guild.id }),
      Ticket.countDocuments({ guildId: interaction.guild.id, status: 'open' }),
      Ticket.countDocuments({ guildId: interaction.guild.id, status: 'closed' }),
      Ticket.countDocuments({ guildId: interaction.guild.id, status: 'deleted' }),
    ]);

    // Top categorias
    const byCategory = await Ticket.aggregate([
      { $match: { guildId: interaction.guild.id } },
      { $group: { _id: '$categoryName', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 },
    ]);

    const embed = new EmbedBuilder()
      .setColor(COLORS.PRIMARY)
      .setTitle(`📊 Estatísticas de Tickets — ${interaction.guild.name}`)
      .addFields(
        { name: '📊 Total', value: String(total), inline: true },
        { name: '🟢 Abertos', value: String(open), inline: true },
        { name: '🔴 Fechados', value: String(closed), inline: true },
        { name: '🗑️ Excluídos', value: String(deleted), inline: true },
        {
          name: '📂 Por Categoria',
          value: byCategory.length > 0
            ? byCategory.map(c => `**${c._id}**: ${c.count}`).join('\n')
            : 'Nenhum dado',
          inline: false,
        },
      )
      .setTimestamp();

    return interaction.editReply({ embeds: [embed] });
  },
};
