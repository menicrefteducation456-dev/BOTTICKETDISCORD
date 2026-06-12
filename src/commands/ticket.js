const { SlashCommandBuilder } = require('discord.js');
const { getOrCreateConfig, categorySelectMenu } = require('../utils/ticketUtils');
const { panelEmbed } = require('../embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ticket')
    .setDescription('Abrir um ticket de suporte'),

  async execute(interaction, client) {
    const config = await getOrCreateConfig(interaction.guild.id);

    const embed = panelEmbed(config);
    const component = categorySelectMenu(config.ticketCategories);

    return interaction.reply({
      embeds: [embed],
      components: [component],
      ephemeral: true,
    });
  },
};
