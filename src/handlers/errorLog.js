const { EmbedBuilder } = require('discord.js');
const { ERROR_LOG_CHANNEL_ID, MOD_LOG_CHANNEL_ID } = require('../config');

async function logError(client, context, error) {
    try {
        const channel = await client.channels.fetch(ERROR_LOG_CHANNEL_ID || MOD_LOG_CHANNEL_ID).catch(() => null);
        if (!channel?.isTextBased()) return;

        const message = String(error?.stack || error?.message || error || 'Unknown error');
        const embed = new EmbedBuilder()
            .setTitle('Bot Error')
            .setColor(0xFF0000)
            .addFields(
                { name: 'Context', value: String(context || 'Unknown').slice(0, 200) },
                { name: 'Error', value: `\`\`\`${message.slice(0, 900)}\`\`\`` }
            )
            .setTimestamp();

        await channel.send({ embeds: [embed] });
    } catch (err) {}
}

module.exports = { logError };
