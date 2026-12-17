const { EmbedBuilder } = require('discord.js');

async function notifySuggestionAuthor(client, authorId, payload) {
    if (!authorId) return false;
    try {
        const user = await client.users.fetch(authorId);
        const embed = new EmbedBuilder()
            .setTitle(payload.title)
            .setColor(payload.color)
            .setDescription(payload.description)
            .addFields(
                { name: 'Suggestion ID', value: `#${payload.id}`, inline: true },
                { name: 'Status', value: payload.statusText, inline: true }
            )
            .setTimestamp();

        if (payload.suggestionText) {
            embed.addFields({
                name: 'Your suggestion',
                value: payload.suggestionText.length > 1024 ? `${payload.suggestionText.slice(0, 1021)}...` : payload.suggestionText,
            });
        }
        if (payload.noteLabel && payload.note) {
            embed.addFields({ name: payload.noteLabel, value: payload.note.length > 1024 ? `${payload.note.slice(0, 1021)}...` : payload.note });
        }
        if (payload.warning) {
            embed.addFields({ name: 'Notice', value: payload.warning });
        }

        await user.send({ embeds: [embed] });
        return true;
    } catch (err) {
        return false;
    }
}

module.exports = { notifySuggestionAuthor };
