const { TRASH, ERROR, SUCCESS } = require('../../emojis');
const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { suggestions } = require('../../database/database.js');
const { notifySuggestionAuthor } = require('../../handlers/suggestionNotify');
const { hasHigherStaffAccess } = require('../../utils/access');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('delete-suggestion')
        .setDescription('Mark a suggestion as deleted without removing its message (higher staff only)')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addIntegerOption(o => o.setName('id').setDescription('Suggestion ID').setRequired(true))
        .addStringOption(o => o.setName('reason').setDescription('Reason for deletion').setMaxLength(300)),

    async execute(interaction) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        if (!hasHigherStaffAccess(interaction.member)) {
            return interaction.editReply({ content: `${ERROR} Higher Staff only.` });
        }

        const id = interaction.options.getInteger('id');
        const reason = interaction.options.getString('reason') || 'Removed by staff for inappropriate or incorrect content.';
        const entry = suggestions.get(id);

        if (!entry) {
            return interaction.editReply({ content: `${ERROR} Suggestion #${id} was not found.` });
        }
        if (entry.deleted) {
            return interaction.editReply({ content: `${ERROR} Suggestion #${id} is already deleted.` });
        }

        try {
            const channel = await interaction.client.channels.fetch(entry.channel_id);
            const message = await channel.messages.fetch(entry.msg_id);
            const originalText = entry.content || message.embeds?.[0]?.description || 'No text provided.';

            const newEmbed = new EmbedBuilder()
                .setColor(0x808080)
                .setTitle(`${TRASH} Suggestion #${id} — Deleted`)
                .setDescription('This suggestion was removed by staff.')
                .addFields(
                    { name: 'Status', value: `${TRASH} \`Deleted\``, inline: true },
                    { name: `${TRASH} Deleted By`, value: `<@${interaction.user.id}>`, inline: true },
                    { name: `${TRASH} Deletion Reason`, value: reason, inline: false }
                )
                .setTimestamp(new Date());

            await message.edit({ embeds: [newEmbed] });
            await message.reactions.removeAll().catch(() => {});
            suggestions.markDeleted(id, reason);

            await notifySuggestionAuthor(interaction.client, entry.author_id, {
                title: `${TRASH} Your suggestion was removed`,
                color: 0x808080,
                description: `**Suggestion #${id}** was removed by staff.`,
                statusText: 'Deleted',
                suggestionText: originalText,
                noteLabel: 'Deletion Reason',
                note: reason,
                warning: 'Warning: repeated low-quality, spam, or inappropriate suggestions may result in action taken against your account in this server.',
            });

            return interaction.editReply({ content: `${SUCCESS} Suggestion #${id} was marked as deleted.` });
        } catch (err) {
            console.error('Delete suggestion failed:', err);
            return interaction.editReply({ content: `${ERROR} Could not edit that suggestion embed.` });
        }
    }
};
