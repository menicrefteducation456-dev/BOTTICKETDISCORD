const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ChannelType,
} = require('discord.js');
const { getOrCreateConfig, isAdmin } = require('../utils/ticketUtils');
const { primaryEmbed, successEmbed, errorEmbed, warningEmbed, COLORS } = require('../embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('config')
    .setDescription('Configurar o sistema de tickets')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand(sub =>
      sub.setName('painel')
        .setDescription('Abre o painel de configuração')
    )
    .addSubcommand(sub =>
      sub.setName('staff')
        .setDescription('Adicionar/remover cargo de staff')
        .addRoleOption(opt => opt.setName('cargo').setDescription('Cargo a configurar').setRequired(true))
        .addStringOption(opt =>
          opt.setName('acao')
            .setDescription('Adicionar ou remover')
            .setRequired(true)
            .addChoices(
              { name: '➕ Adicionar como Staff', value: 'add_staff' },
              { name: '➕ Adicionar como Admin', value: 'add_admin' },
              { name: '➖ Remover', value: 'remove' },
            )
        )
    )
    .addSubcommand(sub =>
      sub.setName('canais')
        .setDescription('Configurar canais de logs/transcrição')
        .addChannelOption(opt => opt.setName('logs').setDescription('Canal de logs').setRequired(false).addChannelTypes(ChannelType.GuildText))
        .addChannelOption(opt => opt.setName('transcricoes').setDescription('Canal de transcrições').setRequired(false).addChannelTypes(ChannelType.GuildText))
    )
    .addSubcommand(sub =>
      sub.setName('categoria')
        .setDescription('Gerenciar categorias de ticket')
        .addStringOption(opt =>
          opt.setName('acao')
            .setDescription('Ação')
            .setRequired(true)
            .addChoices(
              { name: '➕ Adicionar', value: 'add' },
              { name: '➖ Remover', value: 'remove' },
              { name: '📋 Listar', value: 'list' },
            )
        )
        .addStringOption(opt => opt.setName('id').setDescription('ID da categoria (para remover)').setRequired(false))
        .addStringOption(opt => opt.setName('nome').setDescription('Nome da categoria (para adicionar)').setRequired(false))
        .addStringOption(opt => opt.setName('emoji').setDescription('Emoji da categoria').setRequired(false))
        .addStringOption(opt => opt.setName('descricao').setDescription('Descrição da categoria').setRequired(false))
    )
    .addSubcommand(sub =>
      sub.setName('geral')
        .setDescription('Configurações gerais')
        .addIntegerOption(opt =>
          opt.setName('max_tickets')
            .setDescription('Máximo de tickets abertos por usuário (1-10)')
            .setMinValue(1).setMaxValue(10).setRequired(false)
        )
        .addBooleanOption(opt => opt.setName('dm_fechamento').setDescription('Enviar DM quando ticket for fechado').setRequired(false))
    )
    .addSubcommand(sub =>
      sub.setName('ver')
        .setDescription('Ver configurações atuais')
    ),

  async execute(interaction, client) {
    const config = await getOrCreateConfig(interaction.guild.id);

    if (!isAdmin(interaction.member, config)) {
      return interaction.reply({ embeds: [errorEmbed('Sem Permissão', 'Apenas administradores podem usar este comando.')], ephemeral: true });
    }

    const sub = interaction.options.getSubcommand();

    // ── PAINEL VISUAL ──
    if (sub === 'painel') {
      return showConfigPanel(interaction, config);
    }

    // ── CONFIGURAR STAFF ──
    if (sub === 'staff') {
      const role = interaction.options.getRole('cargo');
      const acao = interaction.options.getString('acao');

      if (acao === 'add_staff') {
        if (!config.staffRoles.includes(role.id)) {
          config.staffRoles.push(role.id);
          config.adminRoles = config.adminRoles.filter(r => r !== role.id);
        }
        await config.save();
        return interaction.reply({ embeds: [successEmbed('Staff', `${role} adicionado como **Staff**.`)], ephemeral: true });
      }

      if (acao === 'add_admin') {
        if (!config.adminRoles.includes(role.id)) {
          config.adminRoles.push(role.id);
          config.staffRoles = config.staffRoles.filter(r => r !== role.id);
        }
        await config.save();
        return interaction.reply({ embeds: [successEmbed('Admin', `${role} adicionado como **Admin do Bot**.`)], ephemeral: true });
      }

      if (acao === 'remove') {
        config.staffRoles = config.staffRoles.filter(r => r !== role.id);
        config.adminRoles = config.adminRoles.filter(r => r !== role.id);
        await config.save();
        return interaction.reply({ embeds: [successEmbed('Removido', `${role} removido da staff.`)], ephemeral: true });
      }
    }

    // ── CONFIGURAR CANAIS ──
    if (sub === 'canais') {
      const logs = interaction.options.getChannel('logs');
      const transcricoes = interaction.options.getChannel('transcricoes');

      if (!logs && !transcricoes) return interaction.reply({ embeds: [errorEmbed('Erro', 'Informe pelo menos um canal.')], ephemeral: true });

      if (logs) config.logChannel = logs.id;
      if (transcricoes) config.transcriptChannel = transcricoes.id;
      await config.save();

      const fields = [];
      if (logs) fields.push(`📋 Logs → ${logs}`);
      if (transcricoes) fields.push(`📄 Transcrições → ${transcricoes}`);

      return interaction.reply({ embeds: [successEmbed('Canais Configurados', fields.join('\n'))], ephemeral: true });
    }

    // ── CATEGORIAS ──
    if (sub === 'categoria') {
      const acao = interaction.options.getString('acao');

      if (acao === 'list') {
        if (config.ticketCategories.length === 0) {
          return interaction.reply({ embeds: [warningEmbed('Categorias', 'Nenhuma categoria configurada. Use `acao: Adicionar` para criar.')], ephemeral: true });
        }

        const list = config.ticketCategories.map(c =>
          `${c.emoji || '🎫'} **${c.name}** (\`${c.id}\`)\n> ${c.description || 'Sem descrição'}`
        ).join('\n\n');

        return interaction.reply({ embeds: [primaryEmbed('📂 Categorias', list)], ephemeral: true });
      }

      if (acao === 'add') {
        const nome = interaction.options.getString('nome');
        if (!nome) return interaction.reply({ embeds: [errorEmbed('Erro', 'Informe o nome da categoria.')], ephemeral: true });

        const id = nome.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');
        if (config.ticketCategories.find(c => c.id === id)) {
          return interaction.reply({ embeds: [errorEmbed('Já existe', `Já existe uma categoria com o ID \`${id}\``)], ephemeral: true });
        }

        config.ticketCategories.push({
          id,
          name: nome,
          emoji: interaction.options.getString('emoji') || '🎫',
          description: interaction.options.getString('descricao') || 'Abrir um ticket',
        });

        await config.save();
        return interaction.reply({ embeds: [successEmbed('Categoria Criada', `Categoria **${nome}** criada com ID \`${id}\``)], ephemeral: true });
      }

      if (acao === 'remove') {
        const id = interaction.options.getString('id');
        if (!id) return interaction.reply({ embeds: [errorEmbed('Erro', 'Informe o ID da categoria com `id`.')], ephemeral: true });

        const before = config.ticketCategories.length;
        config.ticketCategories = config.ticketCategories.filter(c => c.id !== id);

        if (config.ticketCategories.length === before) {
          return interaction.reply({ embeds: [errorEmbed('Não encontrado', `Nenhuma categoria com ID \`${id}\` encontrada.`)], ephemeral: true });
        }

        await config.save();
        return interaction.reply({ embeds: [successEmbed('Removida', `Categoria \`${id}\` removida.`)], ephemeral: true });
      }
    }

    // ── CONFIGURAÇÕES GERAIS ──
    if (sub === 'geral') {
      const maxTickets = interaction.options.getInteger('max_tickets');
      const dmFechamento = interaction.options.getBoolean('dm_fechamento');

      if (maxTickets !== null) config.maxOpenTickets = maxTickets;
      if (dmFechamento !== null) config.dmOnClose = dmFechamento;

      await config.save();

      return interaction.reply({
        embeds: [successEmbed('Configurações Salvas', [
          maxTickets !== null ? `📊 Máximo de tickets: **${maxTickets}**` : '',
          dmFechamento !== null ? `📬 DM no fechamento: **${dmFechamento ? 'Ativado' : 'Desativado'}**` : '',
        ].filter(Boolean).join('\n'))],
        ephemeral: true,
      });
    }

    // ── VER CONFIGURAÇÕES ──
    if (sub === 'ver') {
      const staffList = config.staffRoles.length > 0 ? config.staffRoles.map(r => `<@&${r}>`).join(', ') : 'Nenhum';
      const adminList = config.adminRoles.length > 0 ? config.adminRoles.map(r => `<@&${r}>`).join(', ') : 'Nenhum';
      const catList = config.ticketCategories.length > 0
        ? config.ticketCategories.map(c => `${c.emoji} ${c.name}`).join(', ')
        : 'Nenhuma';

      const embed = new EmbedBuilder()
        .setColor(COLORS.PRIMARY)
        .setTitle('⚙️ Configurações do Sistema de Tickets')
        .addFields(
          { name: '🛡️ Staff', value: staffList, inline: true },
          { name: '👑 Admin do Bot', value: adminList, inline: true },
          { name: '\u200b', value: '\u200b', inline: true },
          { name: '📋 Canal de Logs', value: config.logChannel ? `<#${config.logChannel}>` : 'Não configurado', inline: true },
          { name: '📄 Canal de Transcrições', value: config.transcriptChannel ? `<#${config.transcriptChannel}>` : 'Não configurado', inline: true },
          { name: '📊 Máx. Tickets/Usuário', value: String(config.maxOpenTickets), inline: true },
          { name: '📂 Categorias', value: catList, inline: false },
          { name: '📬 DM no Fechamento', value: config.dmOnClose ? '✅ Ativado' : '❌ Desativado', inline: true },
          { name: '🔢 Total de Tickets', value: String(config.ticketCounter), inline: true },
        )
        .setTimestamp();

      return interaction.reply({ embeds: [embed], ephemeral: true });
    }
  },
};

async function showConfigPanel(interaction, config) {
  const embed = new EmbedBuilder()
    .setColor(COLORS.PRIMARY)
    .setTitle('⚙️ Painel de Configuração')
    .setDescription('Use os botões abaixo para configurar cada parte do sistema de tickets.')
    .addFields(
      {
        name: '🛡️ Staff & Permissões',
        value: `Staff: ${config.staffRoles.length} cargos\nAdmins: ${config.adminRoles.length} cargos`,
        inline: true,
      },
      {
        name: '📊 Canais',
        value: `Logs: ${config.logChannel ? '✅' : '❌'}\nTranscrições: ${config.transcriptChannel ? '✅' : '❌'}`,
        inline: true,
      },
      {
        name: '📂 Categorias',
        value: `${config.ticketCategories.length} categoria(s) configurada(s)`,
        inline: true,
      },
      {
        name: '🔧 Dicas rápidas',
        value: [
          '• `/config staff` — Gerenciar cargos de staff',
          '• `/config canais` — Configurar logs e transcrições',
          '• `/config categoria` — Gerenciar categorias',
          '• `/config geral` — Outras configurações',
          '• `/painel enviar` — Enviar painel de abertura',
        ].join('\n'),
      }
    )
    .setFooter({ text: 'Use os subcomandos de /config para ajustes detalhados' })
    .setTimestamp();

  return interaction.reply({ embeds: [embed], ephemeral: true });
}
