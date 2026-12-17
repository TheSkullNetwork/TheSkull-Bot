const { ERROR, SUCCESS } = require('../../emojis');
const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { suggestions } = require('../../database/database.js');
const { notifySuggestionAuthor } = require('../../handlers/suggestionNotify');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('suggestion-approve')
        .setDescription('Approve a suggestion')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
        .addIntegerOption(o => o.setName('id').setDescription('ID').setRequired(true))
        .addStringOption(o => o.setName('reason').setDescription('Reason')),

    async execute(interaction) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        if (!interaction.member.permissions.has(PermissionFlagsBits.ManageMessages)) {
            return interaction.editReply({ content: `${ERROR} Staff only` });
        }

        const id = interaction.options.getInteger('id');
        const reason = interaction.options.getString('reason') || 'No reason provided';
        const entry = suggestions.get(id);

        if (!entry) return interaction.editReply({ content: `${ERROR} ID not found.` });
        if (entry.deleted) return interaction.editReply({ content: `${ERROR} This suggestion was deleted and cannot be approved.` });

        try {
            const channel = await interaction.client.channels.fetch(entry.channel_id);
            const message = await channel.messages.fetch(entry.msg_id);

            const oldEmbed = message.embeds[0];
            if (!oldEmbed) throw new Error('Suggestion embed not found');
            if (oldEmbed.title && oldEmbed.title.includes('Deleted')) {
                return interaction.editReply({ content: `${ERROR} This suggestion was deleted and cannot be approved.` });
            }

            const originalText = entry.content || oldEmbed.description || 'No text provided.';
            const fields = oldEmbed.fields ? [...oldEmbed.fields] : [];
            const statusIdx = fields.findIndex(f => f.name && f.name.includes('Status'));
            if (statusIdx !== -1) {
                fields[statusIdx] = { name: fields[statusIdx].name, value: `${SUCCESS} \`Approved\``, inline: true };
            }
            fields.push({ name: `${SUCCESS} Approver Note`, value: reason });

            const newEmbed = EmbedBuilder.from(oldEmbed)
                .setFields(fields)
                .setColor(0x00FF00);

            await message.edit({ embeds: [newEmbed] });
            await message.reactions.removeAll().catch(() => {});

            await notifySuggestionAuthor(interaction.client, entry.author_id, {
                title: `${SUCCESS} Your suggestion was approved`,
                color: 0x00FF00,
                description: `Thanks for your submission. **Suggestion #${id}** has been reviewed and approved.`,
                statusText: 'Approved',
                suggestionText: originalText,
                noteLabel: 'Approver Note',
                note: reason,
            });

            return interaction.editReply({ content: `Suggestion #${id} has been approved.` });
        } catch {
            return interaction.editReply({ content: `${ERROR} Could not edit message.` });
        }
    }
};
