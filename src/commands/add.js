const { SlashCommandBuilder, PermissionsBitField } = require('discord.js');
const Ticket = require('../models/Ticket');
const { getOrCreateConfig, isStaff } = require('../utils/ticketUtils');
const { successEmbed, errorEmbed } = require('../embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('add')
    .setDescription('Adicionar um usuário ao ticket atual')
    .addUserOption(opt => opt.setName('usuario').setDescription('Usuário a adicionar').setRequired(true)),

  async execute(interaction) {
    const config = await getOrCreateConfig(interaction.guild.id);
    const ticket = await Ticket.findOne({ channelId: interaction.channelId, status: 'open' });

    if (!ticket) return interaction.reply({ embeds: [errorEmbed('Erro', 'Este canal não é um ticket ativo.')], ephemeral: true });
    if (!isStaff(interaction.member, config) && interaction.user.id !== ticket.userId) {
      return interaction.reply({ embeds: [errorEmbed('Sem Permissão', 'Apenas a staff ou o dono do ticket pode adicionar usuários.')], ephemeral: true });
    }

    const target = interaction.options.getMember('usuario');
    await interaction.channel.permissionOverwrites.edit(target.id, {
      ViewChannel: true,
      SendMessages: true,
      ReadMessageHistory: true,
      AttachFiles: true,
    });

    await Ticket.updateOne({ channelId: interaction.channelId }, { $addToSet: { participants: target.id } });

    return interaction.reply({ embeds: [successEmbed('Adicionado', `${target} foi adicionado ao ticket.`)] });
  },
};
