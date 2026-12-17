const { ERROR, BAN } = require('../../emojis');
const { PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const { logBanDetails } = require('../../handlers/modlog');

module.exports = {
    name: 'ban',
    async execute(message, args) {
        if (!message.member.permissions.has(PermissionFlagsBits.BanMembers)) {
            return message.reply('You do not have permission to use this command.');
        }

        const target = message.mentions.members.first();
        if (!target) {
            return message.reply('Please mention a user to ban.');
        }

        let days = 1;
        if (/^\d+$/.test(args[1] || '')) {
            days = Number(args[1]);
            if (days < 0 || days > 7) return message.reply(`${ERROR} Days must be between 0 and 7.`);
            args.splice(1, 1);
        }
        const reason = args.slice(1).join(' ') || 'No reason provided';

        if (target.id === message.client.user.id) {
            return message.reply(`${ERROR} I cannot ban myself.`);
        }
        if (target.id === message.guild.ownerId) {
            return message.reply(`${ERROR} I cannot ban the server owner.`);
        }
        if (!message.guild.members.me?.permissions.has(PermissionFlagsBits.BanMembers)) {
            return message.reply(`${ERROR} I need Ban Members permission.`);
        }
        if (target.roles.highest.position >= message.member.roles.highest.position && message.guild.ownerId !== message.author.id) {
            return message.reply(`${ERROR} You can't ban someone with an equal or higher role.`);
        }

        const alreadyBanned = await message.guild.bans.fetch(target.id).then(() => true).catch(() => false);
        if (alreadyBanned) {
            return message.reply(`${ERROR} That user is already banned.`);
        }

        try {
            await target.send({
                embeds: [
                    new EmbedBuilder()
                        .setTitle(`${BAN} You were banned`)
                        .setColor('#FF0000')
                        .setDescription(`You were banned from **${message.guild.name}**.`)
                        .addFields(
                            { name: 'Reason', value: reason, inline: false },
                            { name: 'Moderator', value: message.author.tag, inline: true },
                            { name: 'Messages Deleted', value: `${days} day(s)`, inline: true }
                        )
                        .setTimestamp()
                ]
            });
        } catch (e) {}

        try {
            await message.guild.bans.create(target.user, {
                reason,
                deleteMessageSeconds: days * 24 * 60 * 60,
            });
        } catch (error) {
            console.error('Ban failed:', error);
            return message.reply(`${ERROR} Ban failed. Check my role position and permissions.`);
        }

        const embed = new EmbedBuilder()
            .setTitle(`${BAN} User Banned`)
            .setColor('#FF0000')
            .setThumbnail(target.user.displayAvatarURL({ dynamic: true }))
            .setDescription(`**${target.user.tag}** was banned from ${message.guild.name}.`)
            .addFields(
                { name: 'Moderator', value: `<@${message.author.id}>`, inline: true },
                { name: 'Messages Deleted', value: `${days} day(s)`, inline: true },
                { name: 'Reason', value: reason, inline: false }
            )
            .setTimestamp();

        await message.channel.send({ embeds: [embed] });

        try {
            await logBanDetails(message.guild, {
                targetId: target.id,
                targetTag: target.user.tag,
                moderatorId: message.author.id,
                moderatorTag: message.author.tag,
                reason,
                deleteDays: days,
            });
        } catch (error) {
            console.error('Ban log failed:', error);
        }
    }
};
