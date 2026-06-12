const { SlashCommandBuilder } = require('discord.js');
const Ticket = require('../models/Ticket');
const { getOrCreateConfig, isStaff } = require('../utils/ticketUtils');
const { successEmbed, errorEmbed } = require('../embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('remove')
    .setDescription('Remover um usuário do ticket atual')
    .addUserOption(opt => opt.setName('usuario').setDescription('Usuário a remover').setRequired(true)),

  async execute(interaction) {
    const config = await getOrCreateConfig(interaction.guild.id);
    const ticket = await Ticket.findOne({ channelId: interaction.channelId, status: 'open' });

    if (!ticket) return interaction.reply({ embeds: [errorEmbed('Erro', 'Este canal não é um ticket ativo.')], ephemeral: true });
    if (!isStaff(interaction.member, config)) {
      return interaction.reply({ embeds: [errorEmbed('Sem Permissão', 'Apenas a staff pode remover usuários.')], ephemeral: true });
    }

    const target = interaction.options.getMember('usuario');
    if (target.id === ticket.userId) {
      return interaction.reply({ embeds: [errorEmbed('Não permitido', 'Não é possível remover o dono do ticket.')], ephemeral: true });
    }

    await interaction.channel.permissionOverwrites.delete(target.id).catch(() => {});
    await Ticket.updateOne({ channelId: interaction.channelId }, { $pull: { participants: target.id } });

    return interaction.reply({ embeds: [successEmbed('Removido', `${target} foi removido do ticket.`)] });
  },
};
