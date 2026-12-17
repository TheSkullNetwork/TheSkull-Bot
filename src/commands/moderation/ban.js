const { ERROR, BAN } = require('../../emojis');
const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, MessageFlags } = require('discord.js');
const { logBanDetails } = require('../../handlers/modlog');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ban')
        .setDescription('Ban a user and delete their recent messages')
        .addUserOption(o => o.setName('target').setDescription('User to ban').setRequired(true))
        .addIntegerOption(o => o.setName('days').setDescription('Days of messages to delete (0-7, default 1)').setMinValue(0).setMaxValue(7))
        .addStringOption(o => o.setName('reason').setDescription('Reason for ban'))
        .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

    async execute(interaction) {
        const user = interaction.options.getUser('target', true);
        const days = interaction.options.getInteger('days') ?? 1;
        const reason = interaction.options.getString('reason') || 'No reason provided';
        const member = interaction.guild.members.cache.get(user.id);

        if (user.id === interaction.client.user.id) {
            return interaction.reply({ content: `${ERROR} I cannot ban myself.`, flags: MessageFlags.Ephemeral });
        }
        if (user.id === interaction.guild.ownerId) {
            return interaction.reply({ content: `${ERROR} I cannot ban the server owner.`, flags: MessageFlags.Ephemeral });
        }
        if (!interaction.guild.members.me?.permissions.has(PermissionFlagsBits.BanMembers)) {
            return interaction.reply({ content: `${ERROR} I need Ban Members permission.`, flags: MessageFlags.Ephemeral });
        }
        if (member && member.roles.highest.position >= interaction.member.roles.highest.position && interaction.guild.ownerId !== interaction.user.id) {
            return interaction.reply({ content: `${ERROR} You can't ban someone with an equal or higher role.`, flags: MessageFlags.Ephemeral });
        }

        const alreadyBanned = await interaction.guild.bans.fetch(user.id).then(() => true).catch(() => false);
        if (alreadyBanned) {
            return interaction.reply({ content: `${ERROR} That user is already banned.`, flags: MessageFlags.Ephemeral });
        }

        await interaction.deferReply();

        try {
            await user.send({
                embeds: [
                    new EmbedBuilder()
                        .setTitle(`${BAN} You were banned`)
                        .setColor(0xFF0000)
                        .setDescription(`You were banned from **${interaction.guild.name}**.`)
                        .addFields(
                            { name: 'Reason', value: reason, inline: false },
                            { name: 'Moderator', value: interaction.user.tag, inline: true },
                            { name: 'Messages Deleted', value: `${days} day(s)`, inline: true }
                        )
                        .setTimestamp()
                ]
            });
        } catch (e) {}

        try {
            await interaction.guild.bans.create(user, {
                reason,
                deleteMessageSeconds: days * 24 * 60 * 60,
            });
        } catch (err) {
            console.error('Ban failed:', err);
            return interaction.editReply({ content: `${ERROR} Ban failed. Check my role position and permissions.` });
        }

        const embed = new EmbedBuilder()
            .setTitle(`${BAN} User Banned`)
            .setColor(0xFF0000)
            .setThumbnail(user.displayAvatarURL({ dynamic: true }))
            .setDescription(`**${user.tag}** was banned from ${interaction.guild.name}.`)
            .addFields(
                { name: 'Moderator', value: `<@${interaction.user.id}>`, inline: true },
                { name: 'Messages Deleted', value: `${days} day(s)`, inline: true },
                { name: 'Reason', value: reason, inline: false }
            )
            .setTimestamp();

        await interaction.editReply({ embeds: [embed] });

        try {
            await logBanDetails(interaction.guild, {
                targetId: user.id,
                targetTag: user.tag,
                moderatorId: interaction.user.id,
                moderatorTag: interaction.user.tag,
                reason,
                deleteDays: days,
            });
        } catch (err) {
            console.error('Ban log failed:', err);
        }
    }
};
