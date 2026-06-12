const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getOrCreateConfig, isStaff, isAdmin } = require('../utils/ticketUtils');
const { COLORS } = require('../embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ajuda')
    .setDescription('Exibir lista de comandos do bot'),

  async execute(interaction) {
    const config = await getOrCreateConfig(interaction.guild.id);
    const staff = isStaff(interaction.member, config);
    const admin = isAdmin(interaction.member, config);

    const embed = new EmbedBuilder()
      .setColor(COLORS.PRIMARY)
      .setTitle('🎫 Sistema de Tickets — Ajuda')
      .setThumbnail(interaction.client.user.displayAvatarURL())
      .addFields(
        {
          name: '👤 Comandos de Usuário',
          value: [
            '`/ticket` — Abrir um novo ticket',
            '`/stats` — Ver suas estatísticas de tickets',
          ].join('\n'),
        },
      );

    if (staff) {
      embed.addFields({
        name: '🛡️ Comandos de Staff',
        value: [
          '`/add @usuario` — Adicionar usuário ao ticket',
          '`/remove @usuario` — Remover usuário do ticket',
          '`/renomear <nome>` — Renomear canal do ticket',
          '`/tickets [filtro]` — Listar tickets abertos',
          '`/stats @usuario` — Ver stats de um usuário',
        ].join('\n'),
      });
    }

    if (admin) {
      embed.addFields(
        {
          name: '👑 Comandos de Admin',
          value: [
            '`/config painel` — Painel de configuração visual',
            '`/config ver` — Ver configurações atuais',
            '`/config staff <cargo> <ação>` — Gerenciar staff',
            '`/config canais <logs> <transcrições>` — Configurar canais',
            '`/config categoria <ação>` — Gerenciar categorias',
            '`/config geral` — Configurações gerais',
            '`/painel enviar [canal]` — Enviar painel de tickets',
            '`/painel atualizar` — Atualizar painel existente',
          ].join('\n'),
        },
      );
    }

    embed
      .addFields({
        name: '🎛️ Botões nos Tickets',
        value: [
          '🔒 **Fechar** — Fecha o ticket com motivo',
          '🛡️ **Painel da Staff** — Acesso rápido (staff only)',
          '🛡️ **Assumir/Liberar** — Reivindicar ticket (staff)',
          '📄 **Transcrição** — Gerar transcrição (staff)',
          '➕ **Adicionar** — Adicionar usuário (staff)',
          '🗑️ **Excluir** — Deletar ticket permanentemente (staff)',
        ].join('\n'),
      })
      .setFooter({ text: `Bot de Tickets • ${interaction.guild.name}` })
      .setTimestamp();

    return interaction.reply({ embeds: [embed], ephemeral: true });
  },
};
