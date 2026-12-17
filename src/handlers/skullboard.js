const { SKULL } = require('../emojis');
const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { SKULLBOARD_CHANNEL_ID, SKULLBOARD_THRESHOLD } = require('../config');
const { skullboard } = require('../database/database');

module.exports = {
    async handleReaction(reaction) {
        if (reaction.emoji.name !== SKULL) return;
        if (!reaction.message.guild) return;
        await reaction.fetch();
        await reaction.message.fetch();
        if (reaction.count < SKULLBOARD_THRESHOLD) return;
        const channel = reaction.message.guild.channels.cache.get(SKULLBOARD_CHANNEL_ID);
        if (!channel || skullboard.has(reaction.message.id)) return;
        const embed = new EmbedBuilder()
            .setColor(0x000000)
            .setAuthor({
                name: reaction.message.author.tag,
                iconURL: reaction.message.author.displayAvatarURL()
            })
            .setDescription(reaction.message.content || '*(No text content)*')
            .addFields(
                { name: 'Author', value: `<@${reaction.message.author.id}>`, inline: true },
                { name: 'Channel', value: `<#${reaction.message.channel.id}>`, inline: true }
            )
            .setFooter({ text: `msg:${reaction.message.id}` })
            .setTimestamp();
        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setLabel('Jump to Message')
                .setStyle(ButtonStyle.Link)
                .setURL(reaction.message.url)
        );
        const skullboardMessage = await channel.send({ embeds: [embed], components: [row] });
        skullboard.add(reaction.message.id);
        await skullboardMessage.react(SKULL);
    }
};
