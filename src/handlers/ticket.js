const { LOCK, SUCCESS, SKULL, UNLOCK, SHIELD, PIN, BOOK, ERROR, GEAR, CLOCK } = require('../emojis');
const {
    ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType,
    EmbedBuilder, MessageFlags, ModalBuilder,
    TextInputBuilder, TextInputStyle
} = require('discord.js');
const { STAFF_ROLE_ID, TICKET_LOG_CHANNEL_ID, TICKET_CATEGORIES } = require('../config');
const { tickets } = require('../database/database');

function formatCreated(timestamp) {
    return new Date(timestamp || Date.now()).toLocaleString([], {
        weekday: 'short', day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
    });
}

function buildEmbed(data) {
    const claimed = data.claimed_by && data.claimed_by !== 'None';
    return new EmbedBuilder()
        .setTitle(`${SKULL} Support Ticket`)
        .setColor(claimed ? '#ffcc00' : '#00ffcc')
        .setDescription(`${data.creator} — a staff member will be with you shortly. <@&${STAFF_ROLE_ID}> has been notified.`)
        .addFields(
            { name: `${PIN} Opened By`, value: `${data.creator}`, inline: true },
            { name: `${BOOK} Category`, value: `\`${data.category || 'General'}\``, inline: true },
            { name: `${CLOCK} Created`, value: formatCreated(data.opened_at), inline: true },
            { name: `${GEAR} Status`, value: claimed ? 'Claimed' : 'Not claimed', inline: true },
            { name: `${SHIELD} Assigned To`, value: claimed ? data.claimed_by : 'None', inline: true }
        )
        .setFooter({ text: 'The Skull Support' })
        .setTimestamp();
}

function buildComponents(data) {
    const claimed = data.claimed_by && data.claimed_by !== 'None';
    const buttons = [];

    if (claimed) {
        buttons.push(
            new ButtonBuilder().setCustomId('ticket_takeover').setLabel(`${GEAR} Take Over`).setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId('ticket_unclaim').setLabel(`${UNLOCK} Unclaim`).setStyle(ButtonStyle.Secondary)
        );
    } else {
        buttons.push(
            new ButtonBuilder().setCustomId('ticket_claim').setLabel(`${SHIELD} Claim Ticket`).setStyle(ButtonStyle.Success)
        );
    }

    buttons.push(
        new ButtonBuilder().setCustomId('ticket_close').setLabel(`${LOCK} Close Ticket`).setStyle(ButtonStyle.Danger)
    );

    return [new ActionRowBuilder().addComponents(...buttons)];
}

async function refreshTicket(interaction, data) {
    if (!data.message_id) return;
    let message;
    try {
        message = await interaction.channel.messages.fetch(data.message_id);
    } catch {
        const recent = await interaction.channel.messages.fetch({ limit: 25 }).catch(() => null);
        message = recent && recent.find(m => m.author.bot && m.embeds[0]?.title?.includes('Support Ticket'));
    }
    if (message) await message.edit({ embeds: [buildEmbed(data)], components: buildComponents(data) });
}

function loadTicket(interaction) {
    let data = tickets.get(interaction.channel.id);
    if (!data) {
        tickets.open(interaction.channel.id, 'Unknown', null, null, interaction.channel.parent?.name || 'General');
        data = tickets.get(interaction.channel.id);
    }
    return data;
}

function requireStaff(interaction) {
    if (interaction.member.permissions.has('ManageMessages')) return false;
    interaction.reply({ content: `${ERROR} Only staff can manage tickets.`, flags: MessageFlags.Ephemeral });
    return true;
}

async function createTicket(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const selected = interaction.values[0];
    const staffRole = interaction.guild.roles.cache.get(STAFF_ROLE_ID);
    if (!staffRole) {
        return interaction.editReply({ content: `${ERROR} Ticket system is misconfigured: \`STAFF_ROLE_ID\` is not a role in this server. Ask an admin to fix \`src/config.json\`.` });
    }

    const parentId = TICKET_CATEGORIES && TICKET_CATEGORIES[selected];
    let parent = null;
    if (parentId) {
        parent = interaction.guild.channels.cache.get(parentId);
        if (!parent || parent.type !== ChannelType.GuildCategory) {
            return interaction.editReply({ content: `${ERROR} Ticket category for \`${selected}\` was not found. Ask an admin to fix \`TICKET_CATEGORIES\` in \`src/config.json\`.` });
        }
    }

    const channel = await interaction.guild.channels.create({
        name: `ticket-${selected}-${interaction.user.username}`,
        parent: parent ? parent.id : undefined,
        permissionOverwrites: [
            { id: interaction.guild.roles.everyone, deny: ['ViewChannel'] },
            { id: interaction.user, allow: ['ViewChannel', 'SendMessages'] },
            { id: staffRole, allow: ['ViewChannel', 'SendMessages'] }
        ]
    });

    const data = {
        creator: interaction.user.tag,
        claimed_by: 'None',
        opened_at: Date.now(),
        category: parent ? parent.name : selected
    };
    const panel = await channel.send({
        content: `<@&${staffRole.id}>`,
        embeds: [buildEmbed(data)],
        components: buildComponents(data)
    });
    tickets.open(channel.id, data.creator, interaction.user.id, panel.id, data.category);

    await interaction.editReply({ content: `${SUCCESS} Ticket created: ${channel}` });
}

async function claimTicket(interaction) {
    if (requireStaff(interaction)) return;
    const data = loadTicket(interaction);
    if (data.claimed_by && data.claimed_by !== 'None') {
        return interaction.reply({ content: `${ERROR} This ticket is already claimed by ${data.claimed_by}. Use Take Over instead.`, flags: MessageFlags.Ephemeral });
    }

    tickets.claim(interaction.channel.id, interaction.user.tag);
    await refreshTicket(interaction, tickets.get(interaction.channel.id));
    await interaction.reply({ content: `${SUCCESS} Ticket claimed by ${interaction.user}`, flags: MessageFlags.Ephemeral });
}

async function takeOverTicket(interaction) {
    if (requireStaff(interaction)) return;
    const data = loadTicket(interaction);
    if (!data.claimed_by || data.claimed_by === 'None') {
        return interaction.reply({ content: `${ERROR} Nobody has claimed this ticket yet. Use Claim Ticket instead.`, flags: MessageFlags.Ephemeral });
    }
    if (data.claimed_by === interaction.user.tag) {
        return interaction.reply({ content: `${ERROR} You already have this ticket.`, flags: MessageFlags.Ephemeral });
    }

    const previous = data.claimed_by;
    tickets.claim(interaction.channel.id, interaction.user.tag);
    await refreshTicket(interaction, tickets.get(interaction.channel.id));
    await interaction.reply({ content: `${SUCCESS} You took over this ticket from ${previous}.`, flags: MessageFlags.Ephemeral });
}

async function unclaimTicket(interaction) {
    if (requireStaff(interaction)) return;
    const data = loadTicket(interaction);
    if (!data.claimed_by || data.claimed_by === 'None') {
        return interaction.reply({ content: `${ERROR} This ticket is not claimed.`, flags: MessageFlags.Ephemeral });
    }

    tickets.unclaim(interaction.channel.id);
    await refreshTicket(interaction, tickets.get(interaction.channel.id));
    await interaction.reply({ content: `${SUCCESS} Ticket unclaimed.`, flags: MessageFlags.Ephemeral });
}

async function promptCloseModal(interaction) {
    if (requireStaff(interaction)) return;
    const modal = new ModalBuilder().setCustomId('close_modal').setTitle('Close Ticket');
    modal.addComponents(new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId('reason').setLabel('Reason for closing').setStyle(TextInputStyle.Paragraph).setRequired(true)
    ));
    await interaction.showModal(modal);
}

async function notifyOwner(interaction, data, reason) {
    let ownerId = data.creator_id;
    if (!ownerId) {
        const member = interaction.guild.members.cache.find(m => m.user.tag === data.creator);
        ownerId = member && member.id;
    }
    if (!ownerId) return;

    let owner;
    try {
        owner = await interaction.client.users.fetch(ownerId);
    } catch (err) {
        console.error('Could not find ticket owner for DM:', err.message);
        return;
    }

    const embed = new EmbedBuilder()
        .setTitle(`${SKULL} Ticket Closed`)
        .setColor('#ff5555')
        .setDescription(`Your ticket in **${interaction.guild.name}** has been closed.`)
        .addFields(
            { name: `${BOOK} Category`, value: `\`${data.category || 'General'}\``, inline: true },
            { name: `${CLOCK} Opened`, value: formatCreated(data.opened_at), inline: true },
            { name: `${CLOCK} Closed`, value: formatCreated(Date.now()), inline: true },
            { name: `${SHIELD} Handled By`, value: data.claimed_by && data.claimed_by !== 'None' ? data.claimed_by : 'Not claimed', inline: true },
            { name: `${LOCK} Closed By`, value: `${interaction.user.tag}`, inline: true },
            { name: `${BOOK} Reason`, value: `${reason.slice(0, 1024)}`, inline: false }
        )
        .setFooter({ text: 'The Skull Support' })
        .setTimestamp();

    try {
        await owner.send({ embeds: [embed] });
    } catch (err) {
        console.error('Ticket owner DM failed:', err.message);
    }
}

async function closeTicket(interaction) {
    try {
        const reason = interaction.fields.getTextInputValue('reason');
        await interaction.deferUpdate();
        const data = tickets.get(interaction.channel.id) || { creator: 'Unknown', claimed_by: 'None' };
        const claimedBy = data.claimed_by || 'None';
        const logChannel = interaction.guild.channels.cache.get(TICKET_LOG_CHANNEL_ID)
            || await interaction.guild.channels.fetch(TICKET_LOG_CHANNEL_ID).catch(() => null);

        if (logChannel) {
            const logEmbed = new EmbedBuilder()
                .setTitle(`${SKULL} Ticket Log`)
                .setColor('#000000')
                .addFields(
                    { name: `${PIN} Ticket`, value: `\`${interaction.channel.name}\``, inline: false },
                    { name: `${BOOK} Category`, value: `\`${data.category || 'General'}\``, inline: true },
                    { name: `${CLOCK} Created`, value: formatCreated(data.opened_at), inline: true },
                    { name: `${UNLOCK} Opened By`, value: `${data.creator}`, inline: true },
                    { name: `${SHIELD} Claimed By`, value: `${claimedBy}`, inline: true },
                    { name: `${LOCK} Closed By`, value: `${interaction.user.tag}`, inline: true },
                    { name: `${BOOK} Reason`, value: `${reason}`, inline: false }
                )
                .setTimestamp()
                .setFooter({ text: 'Ticket closed' });

            await logChannel.send({ embeds: [logEmbed] });
        }

        await notifyOwner(interaction, data, reason);
        tickets.close(interaction.channel.id);
        await interaction.channel.delete();
    } catch (err) {
        console.error('Ticket close error:', err);
        if (interaction.deferred || interaction.replied) {
            await interaction.followUp({ content: `${ERROR} An error occurred while closing the ticket.`, flags: MessageFlags.Ephemeral });
        }
    }
}

module.exports = { createTicket, claimTicket, takeOverTicket, unclaimTicket, promptCloseModal, closeTicket };
