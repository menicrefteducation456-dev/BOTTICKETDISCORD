const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  AttachmentBuilder,
  PermissionsBitField,
} = require('discord.js');
const Ticket = require('../models/Ticket');
const { getOrCreateConfig, isStaff, sendLog, generateTranscript } = require('../utils/ticketUtils');
const { successEmbed, errorEmbed, ticketClosedEmbed, COLORS } = require('../embeds');

module.exports = {
  async execute(interaction, client) {
    const { customId, guild, member } = interaction;

    // ── FECHAR TICKET (modal) ──
    if (customId === 'modal_close_ticket') {
      const reason = interaction.fields.getTextInputValue('close_reason') || 'Nenhum motivo fornecido';
      const ticket = await Ticket.findOne({ channelId: interaction.channelId, status: 'open' });
      if (!ticket) return interaction.reply({ embeds: [errorEmbed('Erro', 'Ticket não encontrado.')], ephemeral: true });

      const config = await getOrCreateConfig(guild.id);
      await interaction.deferReply();

      // Gerar transcrição
      const transcriptText = await generateTranscript(interaction.channel, ticket);
      const attachment = new AttachmentBuilder(
        Buffer.from(transcriptText, 'utf-8'),
        { name: `ticket-${String(ticket.ticketNumber).padStart(4, '0')}-transcript.txt` }
      );

      // Enviar transcrição no canal de transcrições
      if (config.transcriptChannel) {
        try {
          const tChannel = await client.channels.fetch(config.transcriptChannel).catch(() => null);
          if (tChannel) {
            const tEmbed = new EmbedBuilder()
              .setColor(COLORS.TRANSCRIPT)
              .setTitle('📄 Transcrição de Ticket Fechado')
              .addFields(
                { name: '🎫 Ticket', value: `#${String(ticket.ticketNumber).padStart(4, '0')}`, inline: true },
                { name: '👤 Usuário', value: `<@${ticket.userId}>`, inline: true },
                { name: '📂 Categoria', value: ticket.categoryName, inline: true },
                { name: '🔒 Fechado por', value: `<@${member.id}>`, inline: true },
                { name: '📝 Motivo', value: reason, inline: false },
              )
              .setTimestamp();
            await tChannel.send({ embeds: [tEmbed], files: [attachment] });
          }
        } catch (err) {
          console.error('Erro ao enviar transcrição:', err);
        }
      }

      // Atualizar ticket
      ticket.status = 'closed';
      ticket.closedBy = member.id;
      ticket.closedByTag = member.user.tag;
      ticket.closedAt = new Date();
      ticket.closeReason = reason;
      await ticket.save();

      // Remover permissões do usuário
      await interaction.channel.permissionOverwrites.edit(ticket.userId, {
        SendMessages: false,
      }).catch(() => {});

      await sendLog(client, config, 'close', ticket, member.id, { reason });

      // Notificar usuário por DM
      if (config.dmOnClose) {
        try {
          const user = await client.users.fetch(ticket.userId).catch(() => null);
          if (user) {
            const dmEmbed = new EmbedBuilder()
              .setColor(COLORS.CLOSED)
              .setTitle('🔒 Seu ticket foi fechado')
              .addFields(
                { name: '📂 Categoria', value: ticket.categoryName, inline: true },
                { name: '🔢 Número', value: `#${String(ticket.ticketNumber).padStart(4, '0')}`, inline: true },
                { name: '📝 Motivo', value: reason, inline: false },
              )
              .setFooter({ text: `Servidor: ${guild.name}` })
              .setTimestamp();
            await user.send({ embeds: [dmEmbed], files: [attachment] }).catch(() => {});
          }
        } catch {}
      }

      const closedEmbed = ticketClosedEmbed(member, reason, ticket);
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('ticket_reopen').setLabel('Reabrir').setEmoji('🔓').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId('ticket_delete').setLabel('Excluir').setEmoji('🗑️').setStyle(ButtonStyle.Danger),
      );

      return interaction.editReply({
        embeds: [closedEmbed],
        components: [row],
        files: [attachment],
      });
    }

    // ── ADICIONAR USUÁRIO ──
    if (customId === 'modal_add_user') {
      const userInput = interaction.fields.getTextInputValue('user_id').replace(/[<@!>]/g, '');

      try {
        const targetMember = await guild.members.fetch(userInput).catch(() => null);
        if (!targetMember) return interaction.reply({ embeds: [errorEmbed('Usuário', 'Usuário não encontrado.')], ephemeral: true });

        await interaction.channel.permissionOverwrites.edit(targetMember.id, {
          ViewChannel: true,
          SendMessages: true,
          ReadMessageHistory: true,
        });

        // Atualizar participantes no banco
        await Ticket.updateOne(
          { channelId: interaction.channelId },
          { $addToSet: { participants: targetMember.id } }
        );

        return interaction.reply({
          embeds: [successEmbed('Usuário Adicionado', `${targetMember} foi adicionado ao ticket.`)],
        });
      } catch (error) {
        return interaction.reply({ embeds: [errorEmbed('Erro', 'Não foi possível adicionar o usuário.')], ephemeral: true });
      }
    }
  },
};
