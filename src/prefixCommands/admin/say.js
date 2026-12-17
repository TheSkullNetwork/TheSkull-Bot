const { ERROR } = require('../../emojis');
const { hasStaffAccess } = require('../../utils/access');

module.exports = {
    name: 'say',
    description: 'Make the bot send a message as itself (staff only)',
    async execute(message, args) {
        if (!hasStaffAccess(message.member)) {
            return message.reply(`${ERROR} Staff only.`);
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


