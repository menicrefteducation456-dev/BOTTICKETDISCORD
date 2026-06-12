const { SlashCommandBuilder } = require('discord.js');
const Ticket = require('../models/Ticket');
const { getOrCreateConfig, isStaff } = require('../utils/ticketUtils');
const { successEmbed, errorEmbed } = require('../embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('renomear')
    .setDescription('Renomear o canal do ticket atual')
    .addStringOption(opt =>
      opt.setName('nome').setDescription('Novo nome para o canal').setRequired(true).setMaxLength(50)
    ),

  async execute(interaction) {
    const config = await getOrCreateConfig(interaction.guild.id);
    const ticket = await Ticket.findOne({ channelId: interaction.channelId });

    if (!ticket) return interaction.reply({ embeds: [errorEmbed('Erro', 'Este canal não é um ticket.')], ephemeral: true });
    if (!isStaff(interaction.member, config)) {
      return interaction.reply({ embeds: [errorEmbed('Sem Permissão', 'Apenas a staff pode renomear tickets.')], ephemeral: true });
    }

    const nome = interaction.options.getString('nome').toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');

    await interaction.channel.setName(nome);
    return interaction.reply({ embeds: [successEmbed('Canal Renomeado', `Canal renomeado para \`${nome}\`.`)] });
  },
};
