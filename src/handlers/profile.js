const { ROLE_BADGES } = require('../config');
const { profiles } = require('../database/database.js');
const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

function normalizeLink(value) {
    if (typeof value !== 'string') return null;
    let link = value.trim();
    if (!link || /\s/.test(link)) return null;

    if (/^https?:/i.test(link) && !/^https?:\/\//i.test(link)) {
        link = link.replace(/^(https?:)\/*/i, '$1//');
    }
    if (/^https?:\/\//i.test(link) && link.length > /^https?:\/\//i.exec(link)[0].length) return link;
    if (link.startsWith('//')) return `https:${link}`;
    if (/^[a-z][a-z0-9+.-]*:/i.test(link)) return null;
    if (!/^[^\s/@]+\.[^\s/@]{2,}(?:[/?#]|$)/i.test(link)) return null;
    return `https://${link}`;
}

function normalizeGithub(value) {
    const link = normalizeLink(value);
    if (!link) return null;
    try {
        const url = new URL(link);
        const host = url.hostname.toLowerCase();
        if (host !== 'github.com' && host !== 'www.github.com') return null;
        return `https://github.com${url.pathname}${url.search}${url.hash}`;
    } catch {
        return null;
    }
}

function normalizeAge(value) {
    if (typeof value !== 'string') return null;
    const age = value.trim();
    if (!/^\d{1,3}$/.test(age)) return null;
    const number = Number(age);
    return number >= 1 && number <= 120 ? String(number) : null;
}

function normalizeTimezone(value) {
    if (typeof value !== 'string') return null;
    const timezone = value.trim();
    if (!timezone) return null;
    if (/^utc$/i.test(timezone)) return 'UTC';
    try {
        new Intl.DateTimeFormat('en-US', { timeZone: timezone });
        return timezone;
    } catch {
        return null;
    }
}

function ensureProfile(userId) {
    profiles.ensure(userId);
}

function getBadges(member) {
    const badges = [];
    for (const [roleId, badge] of Object.entries(ROLE_BADGES || {})) {
        if (member.roles.cache.has(roleId)) badges.push(badge);
    }
    return badges;
}

function buildProfileButtons(member) {
    const data = profiles.get(member.id);
    const buttons = [];

    const github = normalizeGithub(data.github);
    if (github) {
        buttons.push(new ButtonBuilder().setLabel('GitHub').setStyle(ButtonStyle.Link).setURL(github));
    }
    const portfolio = normalizeLink(data.portfolio);
    if (portfolio) {
        buttons.push(new ButtonBuilder().setLabel('Portfolio').setStyle(ButtonStyle.Link).setURL(portfolio));
    }

    if (!buttons.length) return null;
    return new ActionRowBuilder().addComponents(buttons);
}

module.exports = { ensureProfile, getBadges, buildProfileButtons, normalizeLink, normalizeGithub, normalizeAge, normalizeTimezone };