const { getOrCreateConfig, createTicket, countOpenTickets, sendLog } = require('../utils/ticketUtils');
const { successEmbed, errorEmbed } = require('../embeds');

module.exports = {
  async execute(interaction, client) {
    const { customId, guild, member, values } = interaction;

    // ── SELECIONAR CATEGORIA ──
    if (customId === 'ticket_select_category') {
      const categoryId = values[0];
      const config = await getOrCreateConfig(guild.id);
      const category = config.ticketCategories.find(c => c.id === categoryId);

      if (!category) return interaction.reply({ embeds: [errorEmbed('Categoria', 'Categoria não encontrada.')], ephemeral: true });

      const openCount = await countOpenTickets(guild.id, member.id);
      if (openCount >= config.maxOpenTickets) {
        return interaction.reply({
          embeds: [errorEmbed('Limite de Tickets', `Você já tem **${openCount}** tickets abertos. Feche um antes de abrir outro.`)],
          ephemeral: true,
        });
      }

      await interaction.deferReply({ ephemeral: true });

      try {
        const { ticket, channel } = await createTicket(guild, interaction.user, config, category);
        await sendLog(client, config, 'open', ticket, interaction.user.id);

        return interaction.editReply({
          embeds: [successEmbed('Ticket Aberto!', `Seu ticket foi criado em ${channel}`)],
        });
      } catch (error) {
        console.error('Erro ao criar ticket:', error);
        return interaction.editReply({ embeds: [errorEmbed('Erro', 'Não foi possível criar o ticket.')] });
      }
    }
  },
};
