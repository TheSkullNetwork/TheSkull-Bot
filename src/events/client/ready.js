const { REST, Routes } = require('discord.js');
const { SUCCESS, WARNING, ERROR, INFO, RELOAD, GEAR } = require('../../emojis');
const config = require('../../config.json');

const OPTION_KEYS = ['name', 'description', 'type', 'required', 'choices', 'min_value', 'max_value', 'channel_types', 'autocomplete'];

function normalizeOption(option) {
    const out = {};
    for (const key of OPTION_KEYS) {
        const value = option[key];
        if (value === undefined) continue;
        if ((key === 'required' || key === 'autocomplete') && value === false) continue;
        if ((key === 'choices' || key === 'channel_types') && (!Array.isArray(value) || !value.length)) continue;
        out[key] = value;
    }
    if (Array.isArray(option.options) && option.options.length) out.options = option.options.map(normalizeOption);
    return out;
}

function valueOrNull(value) {
    return value === '' || value === undefined ? null : value;
}

function commandShape(local, remote) {
    const shape = {
        name: local.name,
        type: local.type ?? 1,
        description: valueOrNull(local.description),
        options: (local.options || []).map(normalizeOption),
        default_member_permissions: valueOrNull(local.default_member_permissions)
    };
    for (const key of ['nsfw', 'dm_permission', 'contexts', 'integration_types']) {
        if (local[key] !== undefined) shape[key] = local[key];
    }
    if (!remote) return shape;
    return Object.fromEntries(Object.keys(shape).map(key => [
        key,
        key === 'options' ? (remote.options || []).map(normalizeOption) : valueOrNull(remote[key])
    ]));
}

function sameCommand(local, remote) {
    return JSON.stringify(commandShape(local)) === JSON.stringify(commandShape(local, remote));
}

async function verifyConfig(client) {
    const guild = await client.guilds.fetch(config.GUILD_ID).catch(() => null);
    if (!guild) {
        console.log(`${WARNING} GUILD_ID is not a server the bot is in — fix src/config.json`);
        return;
    }

    await guild.roles.fetch().catch(() => {});

    const roleKeys = ['STAFF_ROLE_ID', 'HIGHER_STAFF_ROLE_ID', 'MEMBER_ROLE_ID'];
    const channelKeys = ['TICKET_LOG_CHANNEL_ID', 'MOD_LOG_CHANNEL_ID', 'ERROR_LOG_CHANNEL_ID', 'SKULLBOARD_CHANNEL_ID', 'SUGGESTIONS_CHANNEL_ID', 'R34_CHANNEL_ID'];

    for (const key of roleKeys) {
        if (!guild.roles.cache.has(config[key])) {
            console.log(`${WARNING} ${key} is not a role in ${guild.name} — fix src/config.json`);
        }
    }
    for (const key of channelKeys) {
        if (!guild.channels.cache.has(config[key])) {
            console.log(`${WARNING} ${key} is not a channel in ${guild.name} — fix src/config.json`);
        }
    }
    for (const [type, id] of Object.entries(config.TICKET_CATEGORIES || {})) {
        if (id && !guild.channels.cache.has(id)) {
            console.log(`${WARNING} TICKET_CATEGORIES.${type} is not a category in ${guild.name} — fix src/config.json`);
        }
    }

    const me = guild.members.me || await guild.members.fetchMe().catch(() => null);
    if (me) {
        const needed = ['ManageRoles', 'ManageChannels', 'ManageMessages', 'SendMessages', 'EmbedLinks', 'AddReactions', 'ReadMessageHistory'];
        const missing = needed.filter(permission => !me.permissions.has(permission));
        if (missing.length) console.log(`${WARNING} Bot is missing permissions in ${guild.name}: ${missing.join(', ')}`);

        const memberRole = guild.roles.cache.get(config.MEMBER_ROLE_ID);
        if (memberRole && me.roles.highest.position <= memberRole.position) {
            console.log(`${WARNING} Bot's highest role is not above MEMBER_ROLE_ID — auto-role will fail in ${guild.name}.`);
        }
    }
}

module.exports = {
    name: 'clientReady',
    once: true,
    async execute(client, commands) {
        console.log(`${SUCCESS} Logged in as ${client.user.tag}`);
        await verifyConfig(client);

        const rest = new REST({ version: '10' }).setToken(process.env.TOKEN);

        let existing = [];
        try {
            existing = await rest.get(Routes.applicationGuildCommands(process.env.CLIENT_ID, config.GUILD_ID));
        } catch (err) {
            console.error(`${ERROR} Failed to fetch existing commands from Discord:`, err);
        }

        const existingMap = new Map(existing.map(c => [c.name, c]));
        const newMap = new Map(commands.map(c => [c.name, c]));

        const added = [];
        const updated = [];
        const removed = [];
        let unchangedCount = 0;

        for (const [name, cmd] of newMap) {
            if (!existingMap.has(name)) {
                added.push(name);
            } else if (!sameCommand(cmd, existingMap.get(name))) {
                updated.push(name);
            } else {
                unchangedCount++;
            }
        }

        for (const name of existingMap.keys()) {
            if (!newMap.has(name)) removed.push(name);
        }

        console.log(`${INFO} Syncing slash commands with Discord...`);
        if (added.length) console.log(`${SUCCESS} Added:     ${added.join(', ')}`);
        if (updated.length) console.log(`${RELOAD} Updated:   ${updated.join(', ')}`);
        if (removed.length) console.log(`${WARNING} Removed:   ${removed.join(', ')}`);
        if (unchangedCount) console.log(`${GEAR} Unchanged: ${unchangedCount} command(s)`);

        if (!added.length && !updated.length && !removed.length) {
            console.log(`${SUCCESS} No changes — commands already in sync.`);
        } else {
            try {
                await rest.put(Routes.applicationGuildCommands(process.env.CLIENT_ID, config.GUILD_ID), { body: commands });
                console.log(`${SUCCESS} Sync complete — ${commands.length} command(s) live in ${client.guilds.cache.get(config.GUILD_ID)?.name || config.GUILD_ID}, no ghosts left behind.`);
            } catch (err) {
                console.error(`${ERROR} Failed to register commands:`, err);
            }
        }
        console.log(`${SUCCESS} TheSkull is working perfectly and online as ${client.user.tag}`);
    }
};
