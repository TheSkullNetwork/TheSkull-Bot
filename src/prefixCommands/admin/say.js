const { ERROR } = require('../../emojis');
const { hasHigherStaffAccess } = require('../../utils/access');

module.exports = {
    name: 'say',
    description: 'Make the bot send a message as itself (higher staff only)',
    async execute(message, args) {
        if (!hasHigherStaffAccess(message.member)) {
            return message.reply(`${ERROR} Higher Staff only.`);
        }

        const text = args.join(' ');
        if (!text) {
            return message.reply(`${ERROR} Usage: \`x!say <text>\``);
        }

        try {
            await message.delete().catch(() => {});
            await message.channel.send(text);
        } catch (err) {
            console.error('Say command error:', err);
            message.reply(`${ERROR} Failed to send the message.`).catch(() => {});
        }
    }
};


