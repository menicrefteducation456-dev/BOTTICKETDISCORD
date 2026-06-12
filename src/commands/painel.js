const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { getOrCreateConfig, isAdmin, categorySelectMenu } = require('../utils/ticketUtils');
const { panelEmbed, errorEmbed, successEmbed } = require('../embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('painel')
    .setDescription('Gerenciar o painel de tickets')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand(sub =>
      sub.setName('enviar')
        .setDescription('Envia o painel de tickets no canal atual')
        .addChannelOption(opt =>
          opt.setName('canal').setDescription('Canal para enviar o painel (padrão: canal atual)').setRequired(false)
        )
    )
    .addSubcommand(sub =>
      sub.setName('atualizar')
        .setDescription('Atualiza o painel existente')
    ),

  async execute(interaction, client) {
    const config = await getOrCreateConfig(interaction.guild.id);

    if (!isAdmin(interaction.member, config)) {
      return interaction.reply({ embeds: [errorEmbed('Sem Permissão', 'Você precisa ser administrador para usar este comando.')], ephemeral: true });
    }

    const sub = interaction.options.getSubcommand();

    if (sub === 'enviar') {
      const targetChannel = interaction.options.getChannel('canal') || interaction.channel;

      await interaction.deferReply({ ephemeral: true });

      const embed = panelEmbed(config);
      const component = categorySelectMenu(config.ticketCategories);

      const msg = await targetChannel.send({ embeds: [embed], components: [component] });

      config.panelChannel = targetChannel.id;
      config.panelMessageId = msg.id;
      await config.save();

      return interaction.editReply({ embeds: [successEmbed('Painel Enviado', `O painel foi enviado em ${targetChannel}`)] });
    }

    if (sub === 'atualizar') {
      if (!config.panelChannel || !config.panelMessageId) {
        return interaction.reply({ embeds: [errorEmbed('Painel não encontrado', 'Use `/painel enviar` para criar o painel primeiro.')], ephemeral: true });
      }

      await interaction.deferReply({ ephemeral: true });

      try {
        const pChannel = await client.channels.fetch(config.panelChannel);
        const pMessage = await pChannel.messages.fetch(config.panelMessageId);

        const embed = panelEmbed(config);
        const component = categorySelectMenu(config.ticketCategories);

        await pMessage.edit({ embeds: [embed], components: [component] });
        return interaction.editReply({ embeds: [successEmbed('Painel Atualizado', 'O painel foi atualizado com sucesso!')] });
      } catch (error) {
        return interaction.editReply({ embeds: [errorEmbed('Erro', 'Não foi possível atualizar o painel. Tente reenviar com `/painel enviar`.')] });
      }
    }
  },
};
