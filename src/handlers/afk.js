const { SLEEP } = require('../emojis');
const { EmbedBuilder } = require('discord.js');
const { afk } = require('../database/database.js');
const { formatDuration } = require('../prefixCommands/misc/afk.js');

async function checkReturn(message, isAfkCommand) {
    const userAfk = afk.get(message.author.id);
    if (isAfkCommand || !userAfk) return;

    const duration = formatDuration(Date.now() - userAfk.since);
    afk.remove(message.author.id);
    const embed = new EmbedBuilder()
        .setTitle(`${SLEEP} Welcome Back`)
        .setDescription(`You were AFK for **${duration}** (${userAfk.pings} ping${userAfk.pings === 1 ? '' : 's'} while away).`)
        .addFields({ name: 'Reason', value: userAfk.reason.slice(0, 1024) })
        .setColor('#00ffcc');
    await message.reply({ embeds: [embed] });
}

async function notifyMentions(message) {
    for (const [userId, mentionedUser] of message.mentions.users) {
        if (userId === message.author.id) continue;
        const mentionedAfk = afk.get(userId);
        if (!mentionedAfk) continue;

        afk.incrementPings(userId);
        const duration = formatDuration(Date.now() - mentionedAfk.since);
        const displayName = message.guild?.members.cache.get(userId)?.displayName || mentionedUser.username;
        const embed = new EmbedBuilder()
            .setTitle(`${SLEEP} ${displayName} is AFK`)
            .setDescription(`**${mentionedAfk.reason.slice(0, 4096)}** \u2014 away for ${duration}`)
            .setColor('#00ffcc');
        const notice = await message.reply({ embeds: [embed] });
        setTimeout(() => notice.delete().catch(() => {}), 4000);
    }
}

module.exports = { checkReturn, notifyMentions };
