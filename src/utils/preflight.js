const { SUCCESS, WARNING, ERROR, INFO } = require('../emojis');

function checkEnvVar(name, validator, required = true) {
    const value = process.env[name];
    if (!value) {
        if (required) {
            console.log(`${ERROR} ${name} is missing from .env`);
            return false;
        }
        console.log(`${WARNING} ${name} is not set — related features are disabled`);
        return true;
    }
    if (validator && !validator(value)) {
        console.log(`${ERROR} ${name} is present but looks malformed`);
        return false;
    }
    console.log(`${SUCCESS} ${name} found`);
    return true;
}

function checkNumericIds(config, keys) {
    let ok = true;
    for (const key of keys) {
        if (config[key] === undefined) continue;
        if (!/^\d{17,20}$/.test(String(config[key]))) {
            console.log(`${ERROR} config.json ${key} is not a valid Discord ID`);
            ok = false;
        }
    }
    return ok;
}

function runPreflightChecks() {
    console.log(`${INFO} Running startup checks...\n`);
    let ok = true;

    ok = checkEnvVar('TOKEN', v => v.split('.').length === 3) && ok;
    ok = checkEnvVar('CLIENT_ID', v => /^\d{17,20}$/.test(v)) && ok;
    checkEnvVar('TOP_GG_TOKEN', null, false);
    checkEnvVar('RULE34_API_KEY', null, false);
    checkEnvVar('RULE34_USER_ID', null, false);

    let config;
    try {
        config = require('../config.json');
        console.log(`${SUCCESS} config.json loaded`);
    } catch (err) {
        console.log(`${ERROR} config.json failed to load: ${err.message}`);
        return false;
    }

    const requiredKeys = [
        'PREFIXES', 'GUILD_ID', 'STAFF_ROLE_ID', 'HIGHER_STAFF_ROLE_ID', 'MEMBER_ROLE_ID',
        'TICKET_LOG_CHANNEL_ID', 'MOD_LOG_CHANNEL_ID', 'ERROR_LOG_CHANNEL_ID',
        'SKULLBOARD_CHANNEL_ID', 'SUGGESTIONS_CHANNEL_ID',
        'SKULLBOARD_THRESHOLD', 'R34_CHANNEL_ID'
    ];
    for (const key of requiredKeys) {
        if (config[key] === undefined) {
            console.log(`${ERROR} config.json missing key: ${key}`);
            ok = false;
        }
    }

    ok = checkNumericIds(config, [
        'GUILD_ID', 'STAFF_ROLE_ID', 'HIGHER_STAFF_ROLE_ID', 'MEMBER_ROLE_ID', 'TICKET_LOG_CHANNEL_ID',
        'MOD_LOG_CHANNEL_ID', 'ERROR_LOG_CHANNEL_ID', 'SKULLBOARD_CHANNEL_ID',
        'SUGGESTIONS_CHANNEL_ID', 'R34_CHANNEL_ID'
    ]) && ok;

    for (const [type, id] of Object.entries(config.TICKET_CATEGORIES || {})) {
        if (id && !/^\d{17,20}$/.test(String(id))) {
            console.log(`${ERROR} config.json TICKET_CATEGORIES.${type} is not a valid Discord ID`);
            ok = false;
        }
    }

    if (ok) console.log(`${SUCCESS} config.json has all required keys`);

    console.log('');
    return ok;
}

module.exports = { runPreflightChecks };
