const {
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  AttachmentBuilder,
  PermissionsBitField,
} = require('discord.js');
const Ticket = require('../models/Ticket');
const { getOrCreateConfig, isStaff, staffTicketButtons, generateTranscript, sendLog } = require('../utils/ticketUtils');
const { successEmbed, errorEmbed, warningEmbed, infoEmbed, COLORS } = require('../embeds');

module.exports = {
  async execute(interaction, client) {
    const { customId, guild, member } = interaction;

    // ── ABRIR TICKET (categoria única / sem categorias) ──
    if (customId === 'ticket_open_general' || customId.startsWith('ticket_open_')) {
      const { categorySelectMenu, createTicket, countOpenTickets, getOrCreateConfig } = require('../utils/ticketUtils');
      const config = await getOrCreateConfig(guild.id);
      const categoryId = customId.replace('ticket_open_', '') || 'general';

      const category = config.ticketCategories.find(c => c.id === categoryId) || {
        id: 'general', name: 'Suporte Geral', emoji: '🎫', description: 'Suporte geral',
      };

      // Verificar limite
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
        return interaction.editReply({
          embeds: [errorEmbed('Erro', 'Não foi possível criar o ticket. Tente novamente.')],
        });
      }
    }

    // ── FECHAR TICKET ──
    if (customId === 'ticket_close') {
      const ticket = await Ticket.findOne({ channelId: interaction.channelId, status: 'open' });
      if (!ticket) return interaction.reply({ embeds: [errorEmbed('Erro', 'Ticket não encontrado ou já fechado.')], ephemeral: true });

      const config = await getOrCreateConfig(guild.id);
      const canClose = member.id === ticket.userId || isStaff(member, config);
      if (!canClose) return interaction.reply({ embeds: [errorEmbed('Sem Permissão', 'Você não tem permissão para fechar este ticket.')], ephemeral: true });

      // Modal para motivo
      const modal = new ModalBuilder()
        .setCustomId('modal_close_ticket')
        .setTitle('Fechar Ticket');

      const reasonInput = new TextInputBuilder()
        .setCustomId('close_reason')
        .setLabel('Motivo do fechamento (opcional)')
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(false)
        .setPlaceholder('Descreva o motivo do fechamento...')
        .setMaxLength(500);

      modal.addComponents(new ActionRowBuilder().addComponents(reasonInput));
      return interaction.showModal(modal);
    }

    // ── REABRIR TICKET ──
    if (customId === 'ticket_reopen') {
      const ticket = await Ticket.findOne({ channelId: interaction.channelId, status: 'closed' });
      if (!ticket) return interaction.reply({ embeds: [errorEmbed('Erro', 'Ticket não encontrado.')], ephemeral: true });

      const config = await getOrCreateConfig(guild.id);
      if (!isStaff(member, config)) return interaction.reply({ embeds: [errorEmbed('Sem Permissão', 'Apenas a staff pode reabrir tickets.')], ephemeral: true });

      await interaction.deferReply();

      // Restaurar permissões do usuário
      await interaction.channel.permissionOverwrites.edit(ticket.userId, {
        ViewChannel: true,
        SendMessages: true,
        ReadMessageHistory: true,
      });

      ticket.status = 'open';
      ticket.closedAt = null;
      ticket.closedBy = null;
      await ticket.save();

      await sendLog(client, config, 'reopen', ticket, member.id);

      return interaction.editReply({
        embeds: [successEmbed('Ticket Reaberto', `O ticket foi reaberto por ${member}.`)],
        components: [new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId('ticket_close').setLabel('Fechar').setEmoji('🔒').setStyle(ButtonStyle.Danger),
          new ButtonBuilder().setCustomId('ticket_delete').setLabel('Excluir').setEmoji('🗑️').setStyle(ButtonStyle.Danger),
        )],
      });
    }

    // ── EXCLUIR TICKET ──
    if (customId === 'ticket_delete') {
      const ticket = await Ticket.findOne({ channelId: interaction.channelId });
      if (!ticket) return interaction.reply({ embeds: [errorEmbed('Erro', 'Ticket não encontrado.')], ephemeral: true });

      const config = await getOrCreateConfig(guild.id);
      if (!isStaff(member, config)) return interaction.reply({ embeds: [errorEmbed('Sem Permissão', 'Apenas a staff pode excluir tickets.')], ephemeral: true });

      // Confirmação
      const confirmRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('ticket_delete_confirm').setLabel('Confirmar Exclusão').setEmoji('🗑️').setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId('ticket_delete_cancel').setLabel('Cancelar').setEmoji('✖️').setStyle(ButtonStyle.Secondary),
      );

      return interaction.reply({
        embeds: [warningEmbed('Confirmar Exclusão', '⚠️ Esta ação é **irreversível**. O canal será deletado permanentemente.\n\nUma transcrição será gerada antes da exclusão.')],
        components: [confirmRow],
        ephemeral: true,
      });
    }

    // ── CONFIRMAR EXCLUSÃO ──
    if (customId === 'ticket_delete_confirm') {
      const ticket = await Ticket.findOne({ channelId: interaction.channelId });
      if (!ticket) return interaction.update({ embeds: [errorEmbed('Erro', 'Ticket não encontrado.')], components: [] });

      const config = await getOrCreateConfig(guild.id);

      await interaction.update({ embeds: [infoEmbed('Gerando transcrição...', 'Aguarde enquanto o ticket é excluído.')], components: [] });

      // Gerar transcrição antes de excluir
      const transcriptText = await generateTranscript(interaction.channel, ticket);
      const attachment = new AttachmentBuilder(
        Buffer.from(transcriptText, 'utf-8'),
        { name: `ticket-${String(ticket.ticketNumber).padStart(4, '0')}-transcript.txt` }
      );

      // Enviar transcrição
      if (config.transcriptChannel) {
        try {
          const tChannel = await client.channels.fetch(config.transcriptChannel).catch(() => null);
          if (tChannel) {
            const tEmbed = new EmbedBuilder()
              .setColor(COLORS.TRANSCRIPT)
              .setTitle('📄 Transcrição de Ticket Excluído')
              .addFields(
                { name: '🎫 Ticket', value: `#${String(ticket.ticketNumber).padStart(4, '0')}`, inline: true },
                { name: '👤 Usuário', value: `<@${ticket.userId}>`, inline: true },
                { name: '📂 Categoria', value: ticket.categoryName, inline: true },
                { name: '🗑️ Excluído por', value: `<@${member.id}>`, inline: true },
              )
              .setTimestamp();
            await tChannel.send({ embeds: [tEmbed], files: [attachment] });
          }
        } catch {}
      }

      // Notificar o usuário por DM
      if (config.dmOnClose) {
        try {
          const user = await client.users.fetch(ticket.userId).catch(() => null);
          if (user) {
            const dmEmbed = new EmbedBuilder()
              .setColor(COLORS.CLOSED)
              .setTitle('🗑️ Ticket Excluído')
              .setDescription(`Seu ticket **#${String(ticket.ticketNumber).padStart(4, '0')}** foi excluído no servidor **${guild.name}**.`)
              .setTimestamp();
            await user.send({ embeds: [dmEmbed], files: [attachment] }).catch(() => {});
          }
        } catch {}
      }

      ticket.status = 'deleted';
      await ticket.save();

      await sendLog(client, config, 'delete', ticket, member.id);

      // Deletar canal após 3s
      setTimeout(async () => {
        await interaction.channel.delete().catch(() => {});
      }, 3000);

      return;
    }

    // ── CANCELAR EXCLUSÃO ──
    if (customId === 'ticket_delete_cancel') {
      return interaction.update({ embeds: [infoEmbed('Cancelado', 'Exclusão cancelada.')], components: [] });
    }

    // ── ASSUMIR / LIBERAR TICKET (CLAIM) ──
    if (customId === 'ticket_claim') {
      const ticket = await Ticket.findOne({ channelId: interaction.channelId, status: 'open' });
      if (!ticket) return interaction.reply({ embeds: [errorEmbed('Erro', 'Ticket não encontrado.')], ephemeral: true });

      const config = await getOrCreateConfig(guild.id);
      if (!isStaff(member, config)) return interaction.reply({ embeds: [errorEmbed('Sem Permissão', 'Apenas a staff pode assumir tickets.')], ephemeral: true });

      await interaction.deferReply();

      if (ticket.claimedBy) {
        // Liberar
        ticket.claimedBy = null;
        ticket.claimedByTag = null;
        ticket.claimedAt = null;
        await ticket.save();

        await sendLog(client, config, 'unclaim', ticket, member.id);

        return interaction.editReply({
          embeds: [infoEmbed('Ticket Liberado', `${member} liberou o ticket. Qualquer staff pode assumir.`)],
          components: [staffTicketButtons(ticket)],
        });
      } else {
        // Assumir
        ticket.claimedBy = member.id;
        ticket.claimedByTag = member.user.tag;
        ticket.claimedAt = new Date();
        await ticket.save();

        await sendLog(client, config, 'claim', ticket, member.id);

        return interaction.editReply({
          embeds: [successEmbed('Ticket Assumido', `${member} assumiu este ticket e irá atendê-lo em breve.`)],
          components: [staffTicketButtons(ticket)],
        });
      }
    }

    // ── PAINEL DA STAFF ──
    if (customId === 'ticket_staff_panel') {
      const ticket = await Ticket.findOne({ channelId: interaction.channelId, status: 'open' });
      if (!ticket) return interaction.reply({ embeds: [errorEmbed('Erro', 'Ticket não encontrado.')], ephemeral: true });

      const config = await getOrCreateConfig(guild.id);
      if (!isStaff(member, config)) return interaction.reply({ embeds: [errorEmbed('Sem Permissão', 'Apenas a staff pode ver este painel.')], ephemeral: true });

      const staffEmbed = new EmbedBuilder()
        .setColor(COLORS.PRIMARY)
        .setTitle('🛡️ Painel da Staff')
        .addFields(
          { name: '🎫 Ticket', value: `#${String(ticket.ticketNumber).padStart(4, '0')}`, inline: true },
          { name: '👤 Usuário', value: `<@${ticket.userId}>`, inline: true },
          { name: '📂 Categoria', value: ticket.categoryName, inline: true },
          { name: '🛡️ Assumido por', value: ticket.claimedBy ? `<@${ticket.claimedBy}>` : 'Ninguém', inline: true },
          { name: '📅 Aberto em', value: `<t:${Math.floor(ticket.createdAt / 1000)}:R>`, inline: true },
        )
        .setTimestamp();

      return interaction.reply({
        embeds: [staffEmbed],
        components: [staffTicketButtons(ticket)],
        ephemeral: true,
      });
    }

    // ── TRANSCRIÇÃO MANUAL ──
    if (customId === 'ticket_transcript') {
      const ticket = await Ticket.findOne({ channelId: interaction.channelId });
      if (!ticket) return interaction.reply({ embeds: [errorEmbed('Erro', 'Ticket não encontrado.')], ephemeral: true });

      const config = await getOrCreateConfig(guild.id);
      if (!isStaff(member, config)) return interaction.reply({ embeds: [errorEmbed('Sem Permissão', 'Apenas a staff pode gerar transcrições.')], ephemeral: true });

      await interaction.deferReply({ ephemeral: true });

      const transcriptText = await generateTranscript(interaction.channel, ticket);
      const attachment = new AttachmentBuilder(
        Buffer.from(transcriptText, 'utf-8'),
        { name: `ticket-${String(ticket.ticketNumber).padStart(4, '0')}-transcript.txt` }
      );

      return interaction.editReply({
        embeds: [successEmbed('Transcrição Gerada', 'O arquivo de transcrição está em anexo.')],
        files: [attachment],
      });
    }

    // ── ADICIONAR USUÁRIO ──
    if (customId === 'ticket_add_user') {
      const ticket = await Ticket.findOne({ channelId: interaction.channelId, status: 'open' });
      if (!ticket) return interaction.reply({ embeds: [errorEmbed('Erro', 'Ticket não encontrado.')], ephemeral: true });

      const config = await getOrCreateConfig(guild.id);
      if (!isStaff(member, config)) return interaction.reply({ embeds: [errorEmbed('Sem Permissão', 'Apenas a staff pode adicionar usuários.')], ephemeral: true });

      const modal = new ModalBuilder()
        .setCustomId('modal_add_user')
        .setTitle('Adicionar Usuário ao Ticket');

      const userInput = new TextInputBuilder()
        .setCustomId('user_id')
        .setLabel('ID do usuário ou @menção')
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setPlaceholder('Ex: 123456789012345678');

      modal.addComponents(new ActionRowBuilder().addComponents(userInput));
      return interaction.showModal(modal);
    }
  },
};
