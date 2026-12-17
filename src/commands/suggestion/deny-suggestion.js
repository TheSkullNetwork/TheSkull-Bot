const { ERROR } = require('../../emojis');
const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { suggestions } = require('../../database/database.js');
const { notifySuggestionAuthor } = require('../../handlers/suggestionNotify');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('deny-suggestion')
        .setDescription('Deny a suggestion')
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
        if (entry.deleted) return interaction.editReply({ content: `${ERROR} This suggestion was deleted and cannot be denied.` });

        try {
            const channel = await interaction.client.channels.fetch(entry.channel_id);
            const message = await channel.messages.fetch(entry.msg_id);

            const oldEmbed = message.embeds[0];
            if (!oldEmbed) throw new Error('Suggestion embed not found');
            if (oldEmbed.title && oldEmbed.title.includes('Deleted')) {
                return interaction.editReply({ content: `${ERROR} This suggestion was deleted and cannot be denied.` });
            }

            const originalText = entry.content || oldEmbed.description || 'No text provided.';
            const fields = oldEmbed.fields ? [...oldEmbed.fields] : [];
            const statusIdx = fields.findIndex(f => f.name && f.name.includes('Status'));
            if (statusIdx !== -1) {
                fields[statusIdx] = { name: fields[statusIdx].name, value: `${ERROR} \`Denied\``, inline: true };
            }
            fields.push({ name: `${ERROR} Denial Note`, value: reason });

            const newEmbed = EmbedBuilder.from(oldEmbed)
                .setFields(fields)
                .setColor(0xFF0000);

            await message.edit({ embeds: [newEmbed] });
            await message.reactions.removeAll().catch(() => {});

            await notifySuggestionAuthor(interaction.client, entry.author_id, {
                title: `${ERROR} Your suggestion was denied`,
                color: 0xFF0000,
                description: `**Suggestion #${id}** was reviewed and denied.`,
                statusText: 'Denied',
                suggestionText: originalText,
                noteLabel: 'Reason',
                note: reason,
            });

            return interaction.editReply({ content: `Suggestion #${id} has been denied.` });
        } catch {
            return interaction.editReply({ content: `${ERROR} Could not edit message.` });
        }
    }
};
