const { SUCCESS, ERROR } = require('../../emojis');
const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { profiles } = require('../../database/database.js');
const { normalizeLink, normalizeGithub, normalizeAge, normalizeTimezone } = require('../../handlers/profile');

const FIELDS = ['bio', 'city', 'pronouns', 'timezone', 'age', 'skills', 'portfolio', 'github'];
const VALIDATORS = {
    portfolio: { normalize: normalizeLink, hint: '`portfolio` needs a full domain or URL, like `skullvension.com` or `https://github.com/username`.' },
    github: { normalize: normalizeGithub, hint: '`github` needs a github.com link, like `github.com/username` or `https://github.com/username`.' },
    timezone: { normalize: normalizeTimezone, hint: '`timezone` needs to be a real timezone, like `UTC`, `America/New_York`, or `Europe/London`.' },
    age: { normalize: normalizeAge, hint: '`age` needs to be a number, like `21`.' },
};

module.exports = {
    data: new SlashCommandBuilder()
        .setName('edit-profile')
        .setDescription('Edit your profile (all fields optional)')
        .addStringOption(o => o.setName('bio').setDescription('A short bio'))
        .addStringOption(o => o.setName('city').setDescription('Your city'))
        .addStringOption(o => o.setName('pronouns').setDescription('Your pronouns'))
        .addStringOption(o => o.setName('timezone').setDescription('Your timezone (optional, e.g. UTC or America/New_York)'))
        .addStringOption(o => o.setName('age').setDescription('Your age (optional, number)'))
        .addStringOption(o => o.setName('skills').setDescription('Your skills'))
        .addStringOption(o => o.setName('portfolio').setDescription('Link to your portfolio (https:// or domain)'))
        .addStringOption(o => o.setName('github').setDescription('GitHub link (github.com/username)')),

    async execute(interaction) {
        const updated = [];
        const normalized = {};

        for (const [field, validator] of Object.entries(VALIDATORS)) {
            const value = interaction.options.getString(field);
            if (value === null) continue;
            const normalizedValue = validator.normalize(value);
            if (!normalizedValue) {
                return interaction.reply({
                    content: `${ERROR} ${validator.hint}`,
                    flags: MessageFlags.Ephemeral,
                });
            }
            normalized[field] = normalizedValue;
        }

        for (const field of FIELDS) {
            const value = Object.prototype.hasOwnProperty.call(normalized, field)
                ? normalized[field]
                : interaction.options.getString(field);
            if (value !== null) {
                profiles.update(interaction.user.id, field, value);
                updated.push(field);
            }
        }

        if (!updated.length) {
            return interaction.reply({
                content: `${ERROR} You didn't provide any fields to update.`,
                flags: MessageFlags.Ephemeral,
            });
        }

        await interaction.reply({
            content: `${SUCCESS} Updated: ${updated.join(', ')}`,
            flags: MessageFlags.Ephemeral,
        });
    }
};
