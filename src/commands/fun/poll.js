const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags, PermissionFlagsBits } = require('discord.js');
const { ERROR } = require('../../emojis');
const { STAFF_ROLE_ID } = require('../../config');

const NUMBER_EMOJIS = ['1\u20e3', '2\u20e3', '3\u20e3', '4\u20e3', '5\u20e3'];
const DURATION_UNITS = { m: 60 * 1000, h: 60 * 60 * 1000, d: 24 * 60 * 60 * 1000 };

function parseDuration(value) {
    if (!value) return 10 * 60 * 1000;
    const match = /^(\d+(?:\.\d+)?)([mhd])?$/i.exec(value.trim());
    if (!match) return null;
    const amount = Number(match[1]);
    if (!Number.isFinite(amount) || amount <= 0) return null;
    const unit = (match[2] || 'm').toLowerCase();
    const ms = amount * DURATION_UNITS[unit];
    return ms >= 60 * 1000 && ms <= 30 * 24 * 60 * 60 * 1000 ? ms : null;
}

function formatDuration(ms) {
    const minutes = Math.round(ms / 60000);
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.floor(minutes / 60);
    const restMinutes = minutes % 60;
    if (hours < 24) return restMinutes ? `${hours}h ${restMinutes}m` : `${hours}h`;
    const days = Math.floor(hours / 24);
    const restHours = hours % 24;
    return restHours ? `${days}d ${restHours}h` : `${days}d`;
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('poll')
        .setDescription('Start a staff-only timed poll')
        .addStringOption(o =>
            o.setName('question')
                .setDescription('The poll question')
                .setRequired(true)
                .setMaxLength(200))
        .addStringOption(o =>
            o.setName('option1')
                .setDescription('First option')
                .setRequired(true)
                .setMaxLength(80))
        .addStringOption(o =>
            o.setName('option2')
                .setDescription('Second option')
                .setRequired(true)
                .setMaxLength(80))
        .addStringOption(o =>
            o.setName('option3')
                .setDescription('Third option')
                .setRequired(false)
                .setMaxLength(80))
        .addStringOption(o =>
            o.setName('option4')
                .setDescription('Fourth option')
                .setRequired(false)
                .setMaxLength(80))
        .addStringOption(o =>
            o.setName('option5')
                .setDescription('Fifth option')
                .setRequired(false)
                .setMaxLength(80))
        .addStringOption(o =>
            o.setName('duration')
                .setDescription('Poll length, e.g. 10m, 2h, 1d (default 10m)')
                .setMaxLength(10)),

    async execute(interaction) {
        const isStaff = interaction.member?.roles?.cache?.has(STAFF_ROLE_ID);
        const isAdmin = interaction.memberPermissions?.has(PermissionFlagsBits.Administrator);
        if (!isStaff && !isAdmin) {
            return interaction.reply({
                content: `${ERROR} Only staff can start polls.`,
                flags: MessageFlags.Ephemeral,
            });
        }

        const question = interaction.options.getString('question', true);
        const duration = parseDuration(interaction.options.getString('duration'));
        if (!duration) {
            return interaction.reply({
                content: `${ERROR} \`duration\` must be like \`10m\`, \`2h\`, or \`1d\` (max 30d).`,
                flags: MessageFlags.Ephemeral,
            });
        }
        const options = [];

        for (let i = 1; i <= 5; i++) {
            const val = interaction.options.getString(`option${i}`);
            if (val) options.push(val);
        }

        const votes = new Map();
        options.forEach((_, i) => votes.set(i, new Set()));

        const getEmbed = (final = false) => {
            const counts = options.map((_, i) => votes.get(i).size);
            const totalVotes = counts.reduce((acc, count) => acc + count, 0);
            const maxVotes = Math.max(...counts);
            const winners = totalVotes > 0 ? counts.flatMap((count, i) => count === maxVotes ? [i] : []) : [];
            const voteText = count => `${count} ${count === 1 ? 'vote' : 'votes'}`;
            const percent = count => totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;

            const optionsBlock = options.map((opt, i) => {
                const count = counts[i];
                const percentage = percent(count);
                const barLength = Math.round(percentage / 10);
                const bar = '█'.repeat(barLength) + '░'.repeat(10 - barLength);
                const isWinner = final && winners.includes(i);
                const marker = isWinner ? '\ud83c\udfc6' : NUMBER_EMOJIS[i];
                return `${marker} **${opt}**\n\`${bar}\` ${voteText(count)} (${percentage}%)`;
            }).join('\n\n');

            let winnerLine = '';
            if (final) {
                if (totalVotes === 0) {
                    winnerLine = '\ud83d\udced **No votes were cast.**';
                } else if (winners.length === 1) {
                    const i = winners[0];
                    winnerLine = `\ud83c\udfc6 **Winner:** ${NUMBER_EMOJIS[i]} **${options[i]}** — ${voteText(counts[i])} (${percent(counts[i])}%)`;
                } else {
                    winnerLine = `\ud83e\udd1d **Tie:** ${winners.map(i => `${NUMBER_EMOJIS[i]} **${options[i]}**`).join(', ')} — ${voteText(maxVotes)} each`;
                }
            }

            const description = winnerLine ? `${winnerLine}\n\n${optionsBlock}` : optionsBlock;

            return new EmbedBuilder()
                .setAuthor({ name: `Poll by ${interaction.user.tag}`, iconURL: interaction.user.displayAvatarURL() })
                .setTitle(`${final ? '\ud83d\udcca Poll Results' : '\ud83d\udcca Live Poll'}: ${question}`)
                .setDescription(description)
                .setColor(final ? '#57F287' : '#5865F2')
                .setThumbnail(interaction.guild?.iconURL({ size: 64 }) || interaction.user.displayAvatarURL())
                .addFields(
                    { name: 'Total Votes', value: String(totalVotes), inline: true },
                    { name: 'Duration', value: formatDuration(duration), inline: true },
                    { name: 'Status', value: final ? 'Closed' : 'Live', inline: true },
                )
                .setFooter({
                    text: final ? 'Poll closed • thanks for voting' : 'Click a button to vote • one vote per member',
                    iconURL: interaction.user.displayAvatarURL(),
                })
                .setTimestamp();
        };

        const getComponents = (final = false) => {
            const optionRow = new ActionRowBuilder();
            options.forEach((_, i) => {
                optionRow.addComponents(
                    new ButtonBuilder()
                        .setCustomId(`poll_${i}`)
                        .setLabel(`${i + 1} (${votes.get(i).size})`)
                        .setEmoji(NUMBER_EMOJIS[i])
                        .setStyle(ButtonStyle.Primary)
                        .setDisabled(final)
                );
            });
            return [optionRow];
        };

        await interaction.reply({ embeds: [getEmbed()], components: getComponents() });
        const message = await interaction.fetchReply();
        const collector = message.createMessageComponentCollector({ time: duration });

        collector.on('collect', async i => {
            const optIndex = Number(i.customId.split('_')[1]);
            if (!Number.isInteger(optIndex) || optIndex < 0 || optIndex >= options.length) return;

            for (const userSet of votes.values()) {
                userSet.delete(i.user.id);
            }
            votes.get(optIndex).add(i.user.id);

            await i.update({ embeds: [getEmbed()], components: getComponents() });
        });

        collector.on('end', async () => {
            try {
                await message.edit({ embeds: [getEmbed(true)], components: getComponents(true) });
            } catch (err) {}
        });
    }
};
