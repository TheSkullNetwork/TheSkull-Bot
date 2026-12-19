const { PermissionFlagsBits } = require('discord.js');
const { STAFF_ROLE_ID, HIGHER_STAFF_ROLE_ID } = require('../config.json');

function hasStaffAccess(member) {
    if (!member) return false;
    if (member.permissions?.has(PermissionFlagsBits.Administrator)) return true;
    return Boolean(member.roles?.cache?.has(STAFF_ROLE_ID));
}

function hasHigherStaffAccess(member) {
    if (!member) return false;
    if (member.permissions?.has(PermissionFlagsBits.Administrator)) return true;
    return Boolean(member.roles?.cache?.has(HIGHER_STAFF_ROLE_ID));
}

module.exports = { hasStaffAccess, hasHigherStaffAccess };
