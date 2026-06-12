const { InteractionType } = require('discord.js');

module.exports = {
  name: 'interactionCreate',
  async execute(interaction, client) {
    // Slash commands
    if (interaction.isChatInputCommand()) {
      const command = client.commands.get(interaction.commandName);
      if (!command) return;

      try {
        await command.execute(interaction, client);
      } catch (error) {
        console.error(`Erro no comando ${interaction.commandName}:`, error);
        const msg = { content: '❌ Ocorreu um erro ao executar este comando.', ephemeral: true };
        if (interaction.replied || interaction.deferred) {
          await interaction.followUp(msg).catch(() => {});
        } else {
          await interaction.reply(msg).catch(() => {});
        }
      }
      return;
    }

    // Botões
    if (interaction.isButton()) {
      const buttonHandler = require('./buttonHandler');
      await buttonHandler.execute(interaction, client).catch(err => {
        console.error('Erro no button handler:', err);
      });
      return;
    }

    // Select menus
    if (interaction.isStringSelectMenu()) {
      const selectHandler = require('./selectHandler');
      await selectHandler.execute(interaction, client).catch(err => {
        console.error('Erro no select handler:', err);
      });
      return;
    }

    // Modals
    if (interaction.isModalSubmit()) {
      const modalHandler = require('./modalHandler');
      await modalHandler.execute(interaction, client).catch(err => {
        console.error('Erro no modal handler:', err);
      });
      return;
    }
  },
};
