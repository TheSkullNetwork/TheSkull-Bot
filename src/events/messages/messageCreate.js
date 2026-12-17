const { ERROR } = require('../../emojis');
const { PREFIXES } = require('../../config');
const { checkReturn, notifyMentions } = require('../../handlers/afk');
const { logError } = require('../../handlers/errorLog');

module.exports = {
    name: 'messageCreate',
    async execute(message) {
        if (message.author.bot) return;

        const matchedPrefix = PREFIXES.find(p => message.content.toLowerCase().startsWith(p));
        const isAfkCommand = matchedPrefix && message.content.toLowerCase().startsWith(`${matchedPrefix}afk`);

        try {
            await checkReturn(message, isAfkCommand);
        } catch (err) {
            console.error('AFK return check error:', err);
            logError(message.client, 'AFK return check', err);
        }
        try {
            await notifyMentions(message);
        } catch (err) {
            console.error('AFK mention notification error:', err);
            logError(message.client, 'AFK mention notification', err);
        }

        if (!matchedPrefix) return;
        const args = message.content.slice(matchedPrefix.length).trim().split(/\s+/);
        const commandName = args.shift().toLowerCase();
        const command = message.client.prefixCommands.get(commandName);
        if (!command) return;

        try {
            await command.execute(message, args);
        } catch (err) {
            console.error(`Prefix command error (${commandName}):`, err);
            logError(message.client, `Prefix command: ${commandName}`, err);
            message.reply(`${ERROR} There was an error running that command.`).catch(() => {});
        }
    }
};
