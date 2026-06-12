const { ActivityType } = require('discord.js');

module.exports = {
  name: 'ready',
  once: true,
  async execute(client) {
    console.log(`\n✅ Bot online como ${client.user.tag}`);
    console.log(`📊 Servidores: ${client.guilds.cache.size}`);
    console.log(`👥 Usuários: ${client.users.cache.size}\n`);

    client.user.setPresence({
      activities: [
        {
          name: '🎫 /ticket | Sistema de Tickets',
          type: ActivityType.Custom,
        },
      ],
      status: 'online',
    });
  },
};
